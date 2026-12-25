// Yürüyen karakter. Model ve hareketler Microsoft Rocketbox (MIT).
import * as THREE from 'three/webgpu';
const yak = THREE.MathUtils.damp, KOK = import.meta.env.BASE_URL;

export async function yayaYukle() {
  const [j, bin, map] = await Promise.all([fetch(KOK + 'model/insan/oyuncu.json').then(r => r.json()), fetch(KOK + 'model/insan/oyuncu.bin').then(r => r.arrayBuffer()), new THREE.TextureLoader().loadAsync(KOK + 'doku/insan_oyuncu.webp')]), al = (K, [o, n]) => new K(bin, o, n); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const g = new THREE.BufferGeometry(), nr = al(Int8Array, j.nr), ks = j.kemik.map(k => { const b = new THREE.Bone(); b.name = k.ad; b.position.fromArray(k.p); b.quaternion.fromArray(k.q); return b; }), model = new THREE.Group(); j.kemik.forEach((k, i) => (k.ust < 0 ? model : ks[k.ust]).add(ks[i]));
  g.setAttribute('position', new THREE.BufferAttribute(al(Float32Array, j.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: j.n * 3 }, (_, i) => nr[Math.floor(i / 3) * 4 + i % 3] / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(al(Uint16Array, j.uv), v => v / 65535), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(al(Uint8Array, j.si)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(al(Uint8Array, j.sw), v => v / 255), 4)); g.setIndex(new THREE.BufferAttribute(al(Uint16Array, j.lod[0]), 1));
  const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ map, roughness: 0.8, alphaTest: 0.4, side: THREE.DoubleSide })), ters = al(Float32Array, j.ters); model.add(m); model.scale.setScalar(0.01); m.normalizeSkinWeights(); m.bind(new THREE.Skeleton(j.deri.map(i => ks[i]), j.deri.map((_, i) => new THREE.Matrix4().fromArray(ters, i * 16))), new THREE.Matrix4().fromArray(j.bagla));
  const klip = {}, adim = {}; for (const ad in j.klip) { const k = j.klip[ad], q = al(Float32Array, k.q), t = Array.from({ length: k.n }, (_, i) => i / (k.n - 1) * k.sure), iz = ks.map((b, s) => { const v = new Float32Array(k.n * 4); for (let i = 0; i < k.n; i++) v.set(q.subarray((i * ks.length + s) * 4, (i * ks.length + s) * 4 + 4), i * 4); return new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', t, v); }); iz.push(new THREE.VectorKeyframeTrack('Bip01.position', t, al(Float32Array, k.p))); klip[ad] = new THREE.AnimationClip(ad, k.sure, iz); adim[ad] = k.hiz * k.sure; }
  return { model, klip, adim };
}

export class Yaya {
  constructor({ model, klip, adim }, harita, carp) {
    this.adim_ = adim; this.faz = 0;
    this.h = harita; this.c = carp; this.kok = new THREE.Group(); this.kok.add(model); this.model = model;
    model.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    this.mix = new THREE.AnimationMixer(model); this.ey = {}; for (const k in klip) { const a = this.ey[k] = this.mix.clipAction(klip[k]); a.play(); a.setEffectiveWeight(k === 'dur' ? 1 : 0); }
    this.x = this.y = this.z = 0; this.yon = 0; this.v = 0; this.vy = 0; this.yerde = true; this.suruyor = false; this.w = { dur: 1 };
  }
  koy(x, z, yon) { this.x = x; this.z = z; this.yon = yon; this.y = this.h.ayak(x, z); this.v = this.vy = 0; }
  // Vapur güvertesi: yer vapura göre tutulur, vapur yürüyünce oyuncu da onunla gider
  gemiyeBin(v, G) { [this.gx, this.gz] = G.yer(...G.bas, v.yol); this.gemi = { v, G }; this.gy = 0; this.vy = this.v = 0; this.yerde = true; this.ga = v.a; this.yon = v.a; this.gemiIzle(); }
  gemiIzle() { const { v, G } = this.gemi, e = v.M.elements, x = this.gx, y = G.y + this.gy, z = this.gz, da = (v.a - this.ga + Math.PI * 5) % (Math.PI * 2) - Math.PI; this.ga = v.a; this.yon += da; this.x = e[0] * x + e[4] * y + e[8] * z + e[12]; this.y = e[1] * x + e[5] * y + e[9] * z + e[13]; this.z = e[2] * x + e[6] * y + e[10] * z + e[14]; return da; }
  adim(dt, g, kamYon, zipla) {
    const L = Math.min(1, Math.hypot(g.x, g.y)), hedef = L * (g.kos ? 5.2 : 1.45 + (L > 0.99 && g.jog ? 1.4 : 0)); this.v = yak(this.v, hedef, hedef > this.v ? 7 : 11, dt);
    if (L > 0.05) { const a = kamYon + Math.atan2(-g.x, g.y); let d = (a - this.yon + Math.PI * 3) % (Math.PI * 2) - Math.PI; this.yon += d * (1 - Math.exp(-11 * dt)); }
    if (this.gemi) { const { v, G } = this.gemi, a = this.yon - v.a; [this.gx, this.gz] = G.yer(this.gx + Math.sin(a) * this.v * dt, this.gz + Math.cos(a) * this.v * dt, v.yol); if (this.yerde && zipla) { this.vy = 4.2; this.yerde = false; } if (!this.yerde) { this.vy -= 11 * dt; this.gy += this.vy * dt; if (this.gy <= 0) { this.gy = this.vy = 0; this.yerde = true; } } return; }
    const ex = this.x, ez = this.z; this.x += Math.sin(this.yon) * this.v * dt; this.z += Math.cos(this.yon) * this.v * dt;
    const r = this.c.daire(this.x, this.z, 0.36, this.y + 0.5); if (r) { this.x += r[0]; this.z += r[1]; if (this.c.isin(ex, this.y + 0.5, ez, this.x, this.y + 0.5, this.z) < 1) { this.x = ex; this.z = ez; } }
    const tr = this.trafik?.it(this.x, this.z, 0.36, this.y); if (tr) { this.x += tr[0]; this.z += tr[1]; }
    const h = this.h; this.x = Math.min(h.x1 - 30, Math.max(h.x0 + 30, this.x)); this.z = Math.min(h.z1 - 30, Math.max(h.z0 + 30, this.z));
    const zem = h.ayak(this.x, this.z, this.y);
    if (this.yerde && zipla) { this.vy = 4.4; this.yerde = false; }
    if (this.yerde && zem < this.y - 0.6) this.yerde = false;
    if (this.yerde) this.y = yak(this.y, zem, 22, dt); else { this.vy -= 11 * dt; this.y += this.vy * dt; if (this.y <= zem) { this.y = zem; this.vy = 0; this.yerde = true; } }
  }
  canlandir(dt) {
    const v = this.v, h = { dur: 0, yuru: 0, kos: 0, depar: 0 }, ara = (a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
    if (this.suruyor) h.dur = 1; else if (!this.yerde) h.kos = 1; else { const a = ara(0.05, 0.9), b = ara(1.8, 2.7), c = ara(3.4, 4.8); h.dur = 1 - a; h.yuru = a * (1 - b); h.kos = b * (1 - c); h.depar = c; }
    let ad = 0, top = 0; for (const k in h) { this.w[k] = yak(this.w[k] || 0, h[k], 10, dt); this.ey[k].setEffectiveWeight(this.w[k]); if (k !== 'dur') { ad += this.adim_[k] * this.w[k]; top += this.w[k]; } }
    // ayak kaymasın: adım evresi gidilen yola bağlı, üç yürüyüş aynı evrede
    if (top > 0.01) this.faz = (this.faz + (this.yerde ? v : 0.8) * dt / Math.max(0.4, ad / top)) % 1; for (const k of ['yuru', 'kos', 'depar']) { this.ey[k].timeScale = 0; this.ey[k].time = this.faz * this.ey[k].getClip().duration; }
    this.mix.update(dt);
    if (!this.suruyor) { this.kok.position.set(this.x, this.y, this.z); this.kok.rotation.set(0, this.yon, 0); }
  }
}
