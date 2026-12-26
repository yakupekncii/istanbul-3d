// Haliç ve Boğaz suyu: şehrin gerçek yansıması, dört ölçekte dalga, güneş parıltısı, kıyı köpüğü.
import * as THREE from 'three/webgpu';
import { positionWorld, positionLocal, cameraPosition, texture, reflector, vec2, vec3, float, normalize, dot, max, pow, mix, exp, smoothstep, time, uniform, Fn, reflect, length, sin, saturate, Discard } from 'three/tsl';
import { kiyiD, gece, lamba, ufukRenk } from './ortak.js';

// Köşe dalgaları (salınım): yön, dalga boyu, yükseklik
const DALGA = [[0.92, 0.39, 27, 0.085], [0.6, 0.8, 16.5, 0.06], [0.99, -0.14, 9.7, 0.04], [0.3, 0.95, 6.1, 0.022]];
export function suYuk(x, z, t) { let y = 0; for (const [a, b, L, A] of DALGA) { const k = 6.283 / L; y += Math.sin((x * a + z * b) * k - Math.sqrt(9.81 * k) * t) * A; } return y; }

export function suKur(dalga, oran = 0.5) {
  // Kamerayla gelen halkalı ağ: yakında sık, uzakta seyrek
  const P = [], I = [], H = 90, D = 128;
  for (let i = 0; i <= H; i++) { const r = 0.8 * (Math.pow(1.107, i) - 1) + i * 0.4; for (let j = 0; j < D; j++) { const a = j / D * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let i = 0; i < H; i++) for (let j = 0; j < D; j++) { const a = i * D + j, b = i * D + (j + 1) % D; I.push(a, b, a + D, b, b + D, a + D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
  const u = { gunes: uniform(new THREE.Vector3(0, 1, 0)), gunesRenk: uniform(new THREE.Color(1, 1, 1)), derin: uniform(new THREE.Color(0.012, 0.05, 0.06)), sacilan: uniform(new THREE.Color(0.03, 0.12, 0.115)), gok: uniform(new THREE.Color(0.3, 0.4, 0.5)), merkez: uniform(new THREE.Vector2()) };
  const m = new THREE.MeshBasicNodeMaterial(); m.fog = true;
  const ayna = reflector({ resolutionScale: oran, bounces: false, generateMipmaps: true }); ayna.target.rotateX(-Math.PI / 2);

  const xz = positionWorld.xz;
  m.positionNode = Fn(() => {
    const w = positionLocal.xz.add(vec2(u.merkez.x, u.merkez.y)), d = length(positionLocal.xz), s = smoothstep(260, 40, d); let y = float(0);
    for (const [a, b, L, A] of DALGA) { const k = 6.283 / L; y = y.add(sin(w.x.mul(a).add(w.y.mul(b)).mul(k).sub(time.mul(Math.sqrt(9.81 * k)))).mul(A)); }
    return vec3(positionLocal.x, y.mul(s), positionLocal.z);
  })();

  m.colorNode = Fn(() => {
    Discard(kiyiD().greaterThan(3)); // alt geçidin içine su girmesin
    const V = cameraPosition.sub(positionWorld), uz = length(V).toVar(), v = V.div(uz).toVar();
    // dalga eğimi: dört ölçek, her biri başka yöne akar
    const ornek = (B, a, hx, hz) => { const c = Math.cos(a), s = Math.sin(a), p = xz.div(B), n = texture(dalga, vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c))).add(vec2(hx, hz).mul(time))).xy.mul(2).sub(1); return vec2(n.x.mul(c).add(n.y.mul(s)), n.y.mul(c).sub(n.x.mul(s))); };
    const esinti = texture(dalga, xz.div(913).add(time.mul(0.0011))).z.toVar(); // rüzgâr yamaları
    const guc = esinti.mul(0.95).add(0.38);
    const egim = ornek(61, 0.35, 0.021, 0.004).mul(0.32).add(ornek(23.7, 1.1, 0.041, -0.012).mul(0.42)).add(ornek(7.9, -0.5, 0.082, 0.03).mul(0.36).mul(smoothstep(420, 30, uz))).add(ornek(2.3, 2.2, 0.17, 0.09).mul(0.26).mul(smoothstep(90, 8, uz))).mul(guc).toVar();
    const e2 = egim.mul(mix(float(1), float(0.42), smoothstep(100, 1500, uz)));
    const N = normalize(vec3(e2.x.mul(0.5), 1, e2.y.mul(0.5))).toVar();
    const nv = max(dot(N, v), 0.02).toVar();
    // Uzakta dalgalar birbirini örter: Fresnel yumuşar
    const F = float(0.02).add(float(0.98).mul(pow(float(1).sub(nv), 5))).mul(mix(float(1), float(0.78), smoothstep(60, 900, uz))).toVar();
    const kay = e2.mul(mix(float(0.15), float(0.03), smoothstep(10, 600, uz)));

    const yan = ayna.sample(ayna.uvNode.add(vec2(kay.x, kay.y.mul(1.9).abs().negate()))).level(mix(float(0.6), float(2.6), smoothstep(30, 500, uz))).rgb.min(u.gok.mul(1.9)).max(ufukRenk(v.negate()).mul(smoothstep(60, 400, uz)).mul(0.4)); // aynanın boş yeri siyah benek bırakmasın
    const kd = kiyiD().negate(); // kıyıdan denize metre
    const sig = exp(max(kd, 0).div(-9)), tepe = saturate(e2.x.mul(0.5).add(0.5));
    const govde = mix(u.derin, u.sacilan, sig.mul(0.55).add(tepe.mul(0.28)).add(esinti.mul(0.12)));
    const gun = pow(max(dot(reflect(v.negate(), N), u.gunes), 0), mix(float(620), float(190), smoothstep(20, 900, uz))).mul(u.gunesRenk).mul(5);
    // köpük: rıhtım dibinde ince, düzensiz çizgi
    const kn = texture(dalga, xz.div(5.3).add(time.mul(vec2(0.02, 0.013)))).z.mul(texture(dalga, xz.div(1.7).sub(time.mul(0.03))).z);
    const kopuk = smoothstep(0.24, 0.5, kn.mul(exp(max(kd.sub(0.2), 0).div(-0.9)).mul(1.2))).mul(0.6);
    const su = mix(govde.mul(u.gok), yan, F).add(gun.mul(F.mul(4).add(0.12)));
    return mix(su, u.gok.mul(0.55).add(lamba.mul(gece).mul(0.05)), kopuk);
  })();
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.add(ayna.target);
  mesh.userData = { u, izle(k) { mesh.position.set(k.x, 0, k.z); u.merkez.value.set(k.x, k.z); } };
  return mesh;
}
