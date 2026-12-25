// Şehrin simge yapıları. Yerleri ve eksenleri harita izinden, biçimleri fotoğraflarından ve bilinen ölçülerinden. Birim metre.
// Her yapı kendi ekseninde kurulur: x kıble yönü, z yana, y yukarı.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec3, float, mix, smoothstep, step, fract, abs, floor, hash, fwidth, normalWorld, positionWorld, positionLocal, cross, normalize, transformNormalToView, uniformArray, select, mx_noise_float } from 'three/tsl';
import { DUVAR_ORT } from './foto.js';
import { gece } from './ortak.js';

const PI = Math.PI, TAS = 0, SIVA = 1, TUGLA = 2, MOLOZ = 3, KURSUN = 4, CAM = 5, ALTIN = 6, YAZI = 7, DOSEME = 8;
const KUR = [0.185, 0.19, 0.188], ALT = [0.75, 0.48, 0.12], CM = [0.03, 0.035, 0.04], MERMER = [0.46, 0.44, 0.4];

class Kutle {
  constructor() { this.p = []; this.n = []; this.u = []; this.r = []; this.i = []; this.T = [0, 0, 1, 0]; }
  yer(x, z, a, f) { const E = this.T, [X, Z, c, s] = E, C = Math.cos(a), S = Math.sin(a); this.T = [X + x * c - z * s, Z + x * s + z * c, c * C - s * S, s * C + c * S]; f(); this.T = E; }
  dort4(k, f) { for (let i = 0; i < k; i++) this.yer(0, 0, i * 2 * PI / k, () => f(i)); }
  nok(x, y, z, nx, ny, nz, u, v, c, t) { const [X, Z, C, S] = this.T; this.p.push(X + x * C - z * S, y, Z + x * S + z * C); this.n.push(nx * C - nz * S, ny, nx * S + nz * C); this.u.push(u, v); this.r.push(c[0], c[1], c[2], t); return this.p.length / 3 - 1; }
  yuz(A, N, c, t, uvs) { // düz çokgen; dönüş yönü normale göre seçilir
    const [a, b, d] = [A[0], A[1], A[2]], x = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), y = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), z = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]), ters = x * N[0] + y * N[1] + z * N[2] < 0;
    const L = Math.hypot(...N) || 1, n = [N[0] / L, N[1] / L, N[2] / L], yatay = Math.abs(n[1]) > 0.7; let o = -1; A.forEach((q, i) => { const w = uvs ? uvs[i] : yatay ? [q[0], q[2]] : [q[2] * n[0] - q[0] * n[2], q[1]], k = this.nok(...q, ...n, w[0], w[1], c, t); if (!i) o = k; });
    for (let i = 1; i < A.length - 1; i++) ters ? this.i.push(o, o + i + 1, o + i) : this.i.push(o, o + i, o + i + 1);
  }
  kutu(x0, x1, z0, z1, y0, y1, c, t = TAS, uc = c, ut = t) {
    this.yuz([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], c, t); this.yuz([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], c, t);
    this.yuz([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], c, t); this.yuz([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], c, t);
    this.yuz([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], uc, ut); if (y0 > 2) this.yuz([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], c, t);
  }
  silme(x0, x1, z0, z1, y, c, tas = 0.35, h = 0.5) { this.kutu(x0 - tas, x1 + tas, z0 - tas, z1 + tas, y - h, y, c, TAS, KUR, KURSUN); }
  prizma(P, y0, y1, c, t, uc = KUR, ut = KURSUN) {
    let A = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; }); const s = A > 0 ? 1 : -1; let u = 0;
    P.forEach((a, i) => { const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.02) return; this.yuz([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [dz * s, 0, -dx * s], c, t, [[u, y0], [u + L, y0], [u + L, y1], [u, y1]]); u += L; });
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(...q)), [])) this.yuz([a, b, d].map(k => [P[k][0], y1, P[k][1]]), [0, 1, 0], uc, ut);
  }
  donel(x, z, prof, c, t, bol = 24, dil = 0, a0 = 0, a1 = 2 * PI) { // prof: [yarıçap, y][] aşağıdan yukarı; dil: kurşun dilimi sayısı
    let vy = 0; const W = bol + 1, R0 = Math.max(...prof.map(q => q[0])), o0 = this.p.length / 3;
    prof.forEach(([R, y], j) => { const g = prof[Math.max(0, j - 1)], s = prof[Math.min(prof.length - 1, j + 1)], dr = s[0] - g[0], dy = s[1] - g[1], L = Math.hypot(dr, dy) || 1; if (j) vy += Math.hypot(R - prof[j - 1][0], y - prof[j - 1][1]); for (let i = 0; i <= bol; i++) { const a = a0 + (a1 - a0) * i / bol, C = Math.cos(a), S = Math.sin(a); this.nok(x + C * R, y, z - S * R, C * dy / L, -dr / L, -S * dy / L, dil ? i / bol * dil : (a - a0) * R0, dil ? vy : prof[0][1] + vy, c, t); } });
    for (let j = 1; j < prof.length; j++) for (let i = 0; i < bol; i++) { const o = o0 + (j - 1) * W + i; this.i.push(o, o + 1, o + W + 1, o, o + W + 1, o + W); }
  }
  kubbe(x, z, R, y, yuk = R * 0.86, { bol = 28, a0 = 0, a1 = 2 * PI, alem = 0, c = KUR, t = KURSUN } = {}) {
    const n = Math.max(6, Math.min(16, Math.round(R * 1.1))), P = [[R * 1.045, y - 0.12], [R * 1.045, y + 0.1]]; for (let i = 0; i <= n; i++) { const a = i / n * PI / 2; P.push([Math.cos(a) * R, y + 0.1 + Math.sin(a) * yuk]); }
    this.donel(x, z, P, c, t, bol, Math.round(R * Math.min(5, 3 + 6 / R) * (a1 - a0) / (2 * PI)), a0, a1); if (alem) this.alem(x, z, y + yuk, alem);
  }
  alem(x, z, y, h) { const r = h * 0.09; this.donel(x, z, [[r * 2.4, y], [r * 1.7, y + h * 0.08], [r * 0.4, y + h * 0.2], [r * 0.5, y + h * 0.26], [r * 1.25, y + h * 0.34], [r * 0.5, y + h * 0.42], [r * 0.35, y + h * 0.48], [r * 0.85, y + h * 0.55], [r * 0.35, y + h * 0.62], [r * 0.6, y + h * 0.68], [r * 0.2, y + h * 0.75], [r * 0.12, y + h]], ALT, ALTIN, 8); }
  kasnak(x, z, R, y0, y1, c, n, { a0 = 0, a1 = 2 * PI, bol = 28, w = 1.1, t = TAS, dis = 0 } = {}) { // pencereli çember duvar
    this.donel(x, z, [[R, y0], [R, y1 - 0.35], [R * 1.03, y1 - 0.3], [R * 1.05, y1 - 0.05], [R * 1.05, y1]], c, t, bol, 0, a0, a1);
    for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + 0.5) / n; this.yer(x, z, -a, () => { this.pencere(R * Math.cos((a1 - a0) / bol / 2), 0, y0 + (y1 - y0) * 0.16, w, (y1 - y0) * 0.66, c); if (dis) this.yer(0, 0, (a1 - a0) / n / 2, () => { this.kutu(R - 0.2, R + dis, -0.35, 0.35, y0 - 0.2, y1 - 0.5, c, t, KUR, KURSUN); }); }); }
  }
  kemerN(w, h, n = 8) { const P = [[-w / 2, 0]], hs = Math.max(0.05, h - w * 0.62); for (let i = 0; i <= n; i++) { const a = i / n * PI; P.push([-Math.cos(a) * w / 2, hs + Math.pow(Math.sin(a), 0.86) * (h - hs)]); } P.push([w / 2, 0]); return P; }
  pencere(x, z, y, w, h, c, { cam = CM, tur = CAM, soveli = 0.17, duz = false } = {}) { // x yönüne bakan kemerli pencere: söve, derinlik, vitray kafes
    const I = duz ? [[-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0]] : this.kemerN(w, h, w > 2.5 ? 14 : 6), O = duz ? [[-w / 2 - soveli, -soveli], [-w / 2 - soveli, h + soveli], [w / 2 + soveli, h + soveli], [w / 2 + soveli, -soveli]] : I.map(([a, b]) => [a * (1 + 2 * soveli / w), b < 0.01 ? -soveli : b + soveli * Math.min(1, b / h)]), f = x + 0.15, g = x + 0.03, s = c.map(v => Math.min(0.85, v * 1.16));
    this.yuz(I.map(([a, b]) => [g, y + b, z + a]), [1, 0, 0], cam, tur, I.map(([a, b]) => [a / w + 0.5 + Math.floor(z * 3.7 + y * 5.3) * 2, b / h + Math.floor(x + y * 2.1)]));
    for (let i = 0; i < I.length; i++) { const j = (i + 1) % I.length, a = I[i], b = I[j], A = O[i], B = O[j], nz = b[1] - a[1], ny = -(b[0] - a[0]); this.yuz([[f, y + a[1], z + a[0]], [f, y + b[1], z + b[0]], [f, y + B[1], z + B[0]], [f, y + A[1], z + A[0]]], [1, 0, 0], s, TAS); this.yuz([[f, y + a[1], z + a[0]], [f, y + b[1], z + b[0]], [g, y + b[1], z + b[0]], [g, y + a[1], z + a[0]]], [0, ny, nz], s, TAS); }
  }
  sira(x, z0, z1, ara, y, w, h, c, o = {}) { const n = Math.max(1, Math.round((z1 - z0) / ara)); for (let i = 0; i < n; i++) { const z = z0 + (z1 - z0) * (i + 0.5) / n; if (!o.bos || Math.abs(z) > o.bos) this.pencere(x, z, y, w, h, c, o); } }
  revak(x, z0, z1, n, y0, yT, c, { kal = 0.45, sutun = true, cs = MERMER } = {}) { // x = sabit çizgisi boyunca sütunlu sivri kemerler
    const g = (z1 - z0) / n, ay = 0.36, w = g - ay * 2, ys = yT - w * 0.6 - 0.7;
    for (let k = 0; k <= n; k++) { const z = z0 + k * g; if (sutun) { this.donel(x, z, [[0.42, y0], [0.42, 0.25], [0.3, 0.35], [0.27, ys - 0.75], [0.3, ys - 0.7], [0.48, ys - 0.25], [0.48, ys - 0.1]], cs, TAS, 10); this.kutu(x - kal, x + kal, z - ay, z + ay, ys - 0.12, ys, cs); } else this.kutu(x - kal, x + kal, z - ay, z + ay, y0, ys, c); const a = k ? z - ay : z, b = k < n ? z + ay : z; for (const s of [-1, 1]) this.yuz([[x + s * kal, ys, a], [x + s * kal, ys, b], [x + s * kal, yT, b], [x + s * kal, yT, a]], [s, 0, 0], c, TAS); }
    for (let k = 0; k < n; k++) { const m = z0 + (k + 0.5) * g, Q = this.kemerN(w, w * 0.6, 12).slice(1, -1); for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], A = [ys + a[1], m + a[0]], B = [ys + b[1], m + b[0]], R = i % 2 ? c : [c[0] * 0.86, c[1] * 0.68, c[2] * 0.6]; for (const s of [-1, 1]) { const X = x + s * kal, h = (P, d) => [X, P[0] + d, P[1]]; this.yuz([h(A, 0), h(B, 0), h(B, 0.45), h(A, 0.45)], [s, 0, 0], R, TAS); this.yuz([h(A, 0.45), h(B, 0.45), [X, yT, B[1]], [X, yT, A[1]]], [s, 0, 0], c, TAS); } this.yuz([[x - kal, ...A], [x - kal, ...B], [x + kal, ...B], [x + kal, ...A]], [0, b[0] - a[0] > 0 ? -1 : 1, 0], c, TAS); } }
  }
  minare(x, z, H, r, serefe, c, { t = TAS, dip = -4, kaide = 0.16 } = {}) {
    const y1 = H * kaide, K = r * 1.55, son = H * 0.79; this.kutu(x - K, x + K, z - K, z + K, dip, y1, c, t); this.donel(x, z, [[K * 1.25, y1], [r * 1.12, y1 + H * 0.06], [r * 1.12, y1 + H * 0.066], [r, y1 + H * 0.07]], c, t, 16);
    const P = [[r, y1 + H * 0.07]], y0 = H * 0.42, ad = (son - 3 - y0) / Math.max(1, serefe - 0.45); for (let k = 0; k < serefe; k++) { const y = y0 + k * ad, a = r * (1 - 0.055 * k), b = a * 0.945; P.push([a, y - 2]); for (let j = 1; j <= 5; j++) P.push([a + r * 0.105 * j, y - 2 + j * 0.36], [a + r * 0.105 * j, y - 2 + j * 0.36 + 0.13]); P.push([a + r * 0.6, y], [a + r * 0.6, y + 1.1], [a + r * 0.52, y + 1.1], [a + r * 0.52, y + 0.05], [b, y + 0.05]); this.yer(x, z, 0.4, () => this.pencere(b * 0.98, 0, y + 0.05, 0.8, 2, c)); }
    const e = P[P.length - 1][0]; P.push([e, son - 0.8], [e * 1.12, son - 0.5], [e * 1.12, son]); this.donel(x, z, P, c, t, 16); this.donel(x, z, [[e * 1.2, son], [e * 1.18, son + 0.15], [e * 0.62, son + (H - son) * 0.42], [0.07, H - 3]], KUR, KURSUN, 16, 16); this.alem(x, z, H - 3.4, 3.4);
  }
  geo() { const g = new THREE.BufferGeometry(), F = (a, l, s) => g.setAttribute(a, new THREE.Float32BufferAttribute(l, s)); F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.u, 2); F('renk', this.r, 4); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

// Dikilitaşın her yüzünde tek sıra oyma işaret
function yaziDoku() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 2048; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 2048); x.strokeStyle = x.fillStyle = '#000'; x.lineWidth = 6; x.lineCap = x.lineJoin = 'round';
  const L = (...p) => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); }, D = (a, b, r, dolu) => { x.beginPath(); x.arc(a, b, r, 0, 7); dolu ? x.fill() : x.stroke(); };
  const S = [() => { D(0, 0, 26); D(0, 0, 6, 1); }, () => { for (const y of [-14, 4, 22]) L(...Array.from({ length: 9 }, (_, i) => [-36 + i * 9, y + (i % 2 ? -8 : 0)])); }, () => { D(0, -20, 13); L([0, -7], [0, 38]); L([-22, 6], [22, 6]); }, () => { x.beginPath(); x.ellipse(-2, 2, 26, 13, -0.35, 0, 7); x.fill(); D(20, -20, 9, 1); L([28, -20], [36, -16]); L([-6, 14], [-6, 34], [4, 34]); L([4, 12], [4, 34]); L([-24, 10], [-38, 22]); }, () => { x.beginPath(); x.ellipse(0, 0, 32, 14, 0, 0, 7); x.stroke(); D(0, 0, 8, 1); L([-6, 14], [-12, 32]); L([12, 13], [26, 28], [34, 20]); }, () => { L([-10, 38], [-10, -20], [4, -36], [12, -18], [2, 0], [-10, 4]); }, () => { L([-36, 14], [-18, 0], [0, 14], [18, 0], [34, 10], [34, -18]); }, () => { x.strokeRect(-26, -20, 52, 40); L([0, -20], [0, 6]); }];
  L([10, 0], [10, 2048]); L([118, 0], [118, 2048]); for (let i = 0; i < 20; i++) { x.save(); x.translate(64, 52 + i * 102.4); S[(i * 5 + (i * i) % 7) % 8](); x.restore(); } const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
let MAT = null;
function malzeme(dk) {
  if (MAT) return MAT; const m = MAT = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), r = attribute('renk', 'vec4'), tur = r.w.add(0.5).floor().toInt(), T_ = k => select(tur.equal(k), float(1), float(0)), kur = T_(KURSUN), cam = T_(CAM), alt = T_(ALTIN), yaz = T_(YAZI), duvar = float(1).sub(kur).sub(cam).sub(alt);
  const kt = uniformArray([2, 0, 1, 2, 0, 0, 0, 5, 2].map(v => new THREE.Vector4(v, 0, 0, 0))).element(tur).x.add(0.5).floor().toInt(), boy = uniformArray([2.4, 5, 2.2, 3.4, 4, 4, 4, 5, 6].map(v => new THREE.Vector4(v, 0, 0, 0))).element(tur).x, fu = uv().div(boy);
  const f0 = texture(dk.foto.renk, fu).depth(kt).rgb.div(uniformArray(DUVAR_ORT.map(c => new THREE.Vector3(...c))).element(kt)).min(vec3(2.4)), f = mix(f0, vec3(f0.r.mul(0.35).add(f0.g.mul(0.65))), T_(TUGLA).mul(0.85)), fy = texture(dk.foto.yuzey, fu).depth(kt), P = positionWorld;
  const leke = mx_noise_float(vec3(P.x.mul(0.16), P.y.mul(0.09), P.z.mul(0.16))).mul(0.5).add(0.5), akma = mx_noise_float(vec3(P.x.mul(1.3), P.y.mul(0.13), P.z.mul(1.3))).mul(0.5).add(0.5), ton = leke.mul(0.42).add(akma.mul(0.38)).add(0.6).mul(float(1).sub(T_(SIVA).mul(0.5))).add(T_(SIVA).mul(0.5));
  // kurşun: dilim dikişleri, uzakta titremesin diye erir
  const d = fract(uv().x).sub(0.5).abs(), er = float(1).sub(smoothstep(0.12, 0.5, fwidth(uv().x))), dikis = smoothstep(0.4, 0.47, d).mul(er), ek = smoothstep(0.46, 0.49, fract(uv().y.div(2.1).add(hash(floor(uv().x)).mul(0.6))).sub(0.5).abs()).mul(er), kr = r.rgb.mul(ton.mul(0.7).add(0.36)).mul(float(1).add(dikis.mul(0.4)).sub(ek.mul(0.25)));
  // pencere kafesi: altıgeni andıran küçük gözler
  const q = uv().mul(vec2(5, 9)), kf = smoothstep(0.32, 0.45, abs(fract(q.x.add(floor(q.y).mul(0.5))).sub(0.5))).max(smoothstep(0.34, 0.46, abs(fract(q.y).sub(0.5)))), ka = float(1).sub(smoothstep(0.25, 0.7, fwidth(q.y))), cr = mix(r.rgb, vec3(0.3, 0.29, 0.27), kf.mul(ka).mul(0.75).add(float(1).sub(ka).mul(0.3)));
  const isaret = texture(yaziDoku(), vec2(uv().x.div(1.5).add(0.5).clamp(0, 1), uv().y.div(19))).r.oneMinus().mul(0.42);
  const dr = r.rgb.mul(mix(vec3(1), f, 0.56)).mul(ton).mul(float(1).sub(isaret.mul(yaz))), c = dr.mul(duvar).add(kr.mul(kur)).add(cr.mul(cam)).add(r.rgb.mul(alt));
  m.colorNode = c; m.metalnessNode = alt.mul(0.85).add(kur.mul(0.25)); m.roughnessNode = duvar.mul(0.86).add(kur.mul(0.52)).add(cam.mul(0.3)).add(alt.mul(0.28));
  const N = normalWorld, dik = step(0.99, abs(N.y)), T = normalize(mix(cross(vec3(0, 1, 0), N).add(vec3(1e-5, 0, 0)), vec3(1, 0, 0), dik)), B = cross(N, T), n = fy.xy.mul(2).sub(1).mul(duvar); m.normalNode = transformNormalToView(normalize(N.add(T.mul(n.x)).add(B.mul(n.y))));
  // geceleri aşağıdan aydınlatılır, pencereler içeriden yanar
  const yuk = positionLocal.y; m.emissiveNode = c.mul(vec3(1, 0.74, 0.44)).mul(duvar.mul(0.55).add(kur.mul(0.2)).add(alt.mul(0.8))).mul(float(1).sub(smoothstep(0, 75, yuk).mul(0.45))).mul(abs(N.y).mul(-0.6).add(1)).mul(gece).add(vec3(1, 0.62, 0.26).mul(cam).mul(float(1).sub(kf.mul(ka).mul(0.8))).mul(gece).mul(0.85)); return m;
}

// ---- Osmanlı selatin camileri ----
const ST = [0.36, 0.33, 0.275];
const CAMI = {
  'Sultanahmet Camii': { o: [271, 1566], a: 0.762, c: [21.5, 3.3], R: 11.75, T: 43, harim: [-9, 52, -29.3, 36], avlu: [-61.8, -9], renk: [0.335, 0.31, 0.262], pen: 28, minare: [[-9.5, -28.5, 64, 1.75, 3], [-9.5, 35.2, 64, 1.75, 3], [51.5, -28.5, 64, 1.75, 3], [51.5, 35.2, 64, 1.75, 3], [-61, -28.5, 56, 1.65, 2], [-61, 35.2, 56, 1.65, 2]] },
  'Süleymaniye Camii': { o: [-815, 360], a: 0.833, c: [27.3, 0.35], R: 13.25, T: 53, harim: [-5, 59.6, -32, 32.7], avlu: [-54.5, -5], renk: [0.38, 0.335, 0.262], pen: 32, yan: true, minare: [[-5.5, -31, 74, 2, 3], [-5.5, 31.8, 74, 2, 3], [-53.6, -31, 56, 1.7, 2], [-53.6, 31.8, 56, 1.7, 2]] },
  'Yeni Camii': { o: [-113, 288], a: 0.849, c: [4, 4.4], R: 8.75, T: 36, harim: [-20, 27.5, -19.5, 28.3], avlu: [-50.2, -20, -16.9, 23.3], renk: [0.335, 0.305, 0.25], pen: 24, minare: [[-20.5, -19, 52, 1.5, 3], [-20.5, 27.8, 52, 1.5, 3]] },
};
const RV = 6.2, KAPI = 2, goz = L => 2 * Math.round((L / 5.3 - 1) / 2) + 1; // revak gözü tek sayıdır: orta göz kapıya denk gelir
function avluOlcu(P) { const [u0, u1, a = P.harim[2], b = P.harim[3]] = P.avlu; return { u: (u0 + u1) / 2, v: (a + b) / 2, D: (u1 - u0) / 2, L: (b - a) / 2, H: P.T * 0.17 + 1.6 }; }

function selatin(K, P, zem) {
  const { c: [cu, cv], R, T, renk: S, harim: [u0, u1, v0, v1], pen } = P, W = T * 0.3, B = T - R * 0.88 - T * 0.105, hs = B - R * 0.86, KR = S.map(v => v * 1.12), gal = 3.6;
  // harim: üç sıra pencereli duvar, yanlarda kemerli dış galeri
  const g0 = v0 + gal, g1 = v1 - gal, w = (u1 - u0) / 2, m = (u0 + u1) / 2, vm = (v0 + v1) / 2, l = (g1 - g0) / 2;
  K.kutu(u0, u1, g0, g1, -5, W, S, TAS, KUR, KURSUN); K.silme(u0, u1, g0, g1, W + 0.15, KR); K.kutu(u0 - 0.15, u1 + 0.15, g0 - 0.15, g1 + 0.15, W * 0.62, W * 0.62 + 0.25, KR);
  for (const [a, D, L] of [[0, w, l], [PI, w, l], [PI / 2, l, w], [-PI / 2, l, w]]) K.yer(m, vm, a, () => {
    const yan = L === w && D === l; K.sira(D, -L + 1.5, L - 1.5, 4.1, W * 0.68, 1.35, W * 0.2, S); K.sira(D, -L + 1.5, L - 1.5, 4.1, W * 0.4, 1.35, W * 0.17, S); K.sira(D, -L + 1.5, L - 1.5, 4.1, 1.3, 1.5, 2.5, S, { duz: true, bos: a === PI ? 3 : 0 });
    if (yan) { const n = Math.round(L * 2 / 3.9); K.revak(D + gal - 0.5, -L + 0.5, L - 0.5, n, -5, W * 0.4 - 0.2, S); K.kutu(D, D + gal, -L, L, W * 0.4 - 0.2, W * 0.4 + 0.05, KR, TAS, KUR, KURSUN); for (const s of [-1, 1]) K.kutu(D, D + gal, s * L - (s > 0 ? 1.6 : 0), s * L + (s > 0 ? 0 : 1.6), -5, W * 0.4, S, TAS, KUR, KURSUN); }
    else if (a === 0) for (const z of [-L + 0.8, -L * 0.42, L * 0.42, L - 0.8]) { K.kutu(D, D + 1.3, z - 1, z + 1, -5, W * 0.86, S); K.kutu(D, D + 0.8, z - 0.8, z + 0.8, W * 0.86, W * 0.95, S, TAS, KUR, KURSUN); }
    else { K.pencere(D + 0.05, 0, 0, 3.2, 6.2, KR, { cam: [0.12, 0.05, 0.025], tur: SIVA, soveli: 0.5 }); }
  });
  K.yer(cu, cv, 0, () => {
    const e1 = Math.min(cu - u0, u1 - cu, cv - g0, g1 - cv) - 0.6, t1 = R * 1.95, yy = W + (hs - W) * 0.34; K.kutu(-Math.min(t1, e1), Math.min(t1, e1), -Math.min(t1, e1), Math.min(t1, e1), W - 0.1, yy, S, TAS, KUR, KURSUN); K.silme(-Math.min(t1, e1), Math.min(t1, e1), -Math.min(t1, e1), Math.min(t1, e1), yy + 0.1, KR, 0.2, 0.35);
    const q = R * 1.1; K.kutu(-q, q, -q, q, W, B - 1.4, S, TAS, KUR, KURSUN);
    K.dort4(4, k => {
      // askı kemeri basamak basamak iner
      for (let j = 0; j < 7; j++) { const h = R * (0.62 + j * 0.085), y = B - j * (B - hs) * 0.115; K.kutu(q - 0.9, q + 0.75, -h, h, hs, y, S, TAS, KUR, KURSUN); }
      if (P.yan && k % 2) { // Süleymaniye'nin yanları: pencereli büyük kemer duvarı ve irili ufaklı kubbeler
        for (const [y, n, h, ge] of [[yy + 1.2, 7, 3.4, 1.5], [yy + (B - yy) * 0.42, 5, 3.1, 1.5], [yy + (B - yy) * 0.7, 3, 2.7, 1.3]]) for (let i = 0; i < n; i++) K.pencere(q + 0.78, (i - (n - 1) / 2) * R * 0.23, y, ge, h, S);
        for (let i = -2; i <= 2; i++) { const r = i % 2 ? R * 0.27 : R * 0.36, x = Math.min(R * 1.78, e1 - R * 0.36), z = i * R * 0.74; K.kasnak(x, z, r, yy - 0.1, yy + 1.7, S, 8, { bol: 16, w: 0.7 }); K.kubbe(x, z, r, yy + 1.7, r * 0.8, { bol: 20, alem: 1.5 }); }
      } else {
        const x = q + 0.35, A = -PI / 2, Rh = R * 0.98; K.kasnak(x, 0, Rh, yy - 0.2, hs, S, 11, { a0: A, a1: -A, bol: 22, w: 1.25, dis: 0.5 }); K.kubbe(x, 0, Rh, hs, B - hs - 0.7, { a0: A, a1: -A, bol: 26 });
        for (const [dx, dz, r] of [[0.84, 0, 0.46], [0.46, -0.82, 0.42], [0.46, 0.82, 0.42]]) { const ex = Math.min(x + dx * R, e1 - r * R * 0.6), ez = dz * R, rr = r * R, y = W + (hs - W) * 0.56; K.kasnak(ex, ez, rr, W, y, S, 9, { bol: 18, w: 0.95 }); K.kubbe(ex, ez, rr, y, rr * 0.72, { bol: 20 }); }
      }
    });
    // ağırlık kuleleri ve köşe kubbeleri
    K.dort4(4, () => K.yer(0, 0, PI / 4, () => {
      const x = R * 1.6, r = R * 0.29, y = B + T * 0.02; K.donel(x, 0, [[r, W], [r, y - 0.6], [r * 1.12, y - 0.35], [r * 1.12, y]], S, TAS, 8); K.kubbe(x, 0, r * 1.05, y, r * 1.05, { bol: 16, alem: 1.8 });
      const kx = Math.min(R * 2.72, e1 * 1.414 - R * 0.42 * 1.2), kr = R * 0.4, ky = W + 2.6; K.kasnak(kx, 0, kr, W - 0.1, ky, S, 8, { bol: 16, w: 0.9 }); K.kubbe(kx, 0, kr, ky, kr * 0.8, { bol: 20, alem: 1.8 });
    }));
    K.dort4(4, () => { K.kutu(R * 0.8, R * 1.45, R * 0.8, R * 1.45, W, hs + (B - hs) * 0.22, S, TAS, KUR, KURSUN); });
    // ana kubbe
    const D = T - R * 0.88; K.donel(0, 0, [[R * 1.16, B - 1.5], [R * 1.16, B - 0.2], [R * 1.03, B]], S, TAS, 40); K.kasnak(0, 0, R * 1.02, B - 0.1, D, S, pen, { bol: pen * 2, w: 1.15, dis: 0.75 }); K.kubbe(0, 0, R, D, R * 0.88, { bol: 56, alem: T * 0.105 });
  });
  for (const [u, v, H, r, s] of P.minare) K.minare(u, v, H, r, s, S);
  avlu(K, P, zem);
}

function avlu(K, P, zem) {
  const { u, v, D: DU, L: DV, H } = avluOlcu(P), S = P.renk, KR = S.map(q => q * 1.12), yR = H - 1.5;
  // mermer döşeme arazinin üstüne oturur
  const n = 16; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => { const x = u - DU + DU * 2 * a / n, z = v - DV + DV * 2 * b / n; return [x, zem(x, z) + 0.05, z]; }); K.yuz([q[0], q[1], q[2]], [0, 1, 0], MERMER, DOSEME); K.yuz([q[0], q[2], q[3]], [0, 1, 0], MERMER, DOSEME); }
  for (const [a, D, L, dis] of [[PI, DU, DV, 1], [PI / 2, DV, DU, 1], [-PI / 2, DV, DU, 1], [0, DU, DV, 0]]) K.yer(u, v, a, () => {
    if (dis) {
      for (const s of [-1, 1]) K.kutu(D - 1, D, s > 0 ? KAPI : -L, s > 0 ? L : -KAPI, -5, H, S, TAS, KUR, KURSUN); K.kutu(D - 1, D, -KAPI, KAPI, 5.4, H, S, TAS, KUR, KURSUN); K.kutu(D - 1.2, D + 0.3, -L, L, H - 0.4, H + 0.1, KR, TAS, KUR, KURSUN);
      K.sira(D, -L + 2.5, L - 2.5, 4.4, 1.4, 1.35, 2.2, S, { bos: 5.2, duz: true }); K.sira(D, -L + 2.5, L - 2.5, 4.4, H * 0.55, 1.25, 1.9, S, { bos: 5.2 });
      // taç kapı
      const t = H + 3.2; for (const s of [-1, 1]) K.kutu(D - 1, D + 1.3, s > 0 ? KAPI : -4.6, s > 0 ? 4.6 : -KAPI, -5, t, KR); K.revak(D + 0.15, -KAPI - 0.36, KAPI + 0.36, 1, 0, t - 1.2, KR, { kal: 1.12, sutun: false }); K.kutu(D - 1, D + 1.3, -KAPI, KAPI, t - 1.25, t, KR); K.kutu(D - 1.2, D + 1.6, -4.9, 4.9, t, t + 0.5, KR, TAS, KUR, KURSUN); K.kubbe(D + 0.15, 0, 1.9, t + 0.5, 1.6, { bol: 18, alem: 1.6 });
    }
    // revak: sütun, kemer, küçük kubbeler
    const ic = D - RV, l = L - RV, b = goz(l * 2); K.revak(ic, -l, l, b, -3, yR, S); K.kutu(ic - 0.6, D - (dis ? 1 : 0), -l - 0.45, l + 0.45, yR, yR + 0.5, KR, TAS, KUR, KURSUN);
    for (let i = 0; i < b; i++) { const z = -l + l * 2 * (i + 0.5) / b; K.donel(D - RV / 2 - 0.3, z, [[2.35, yR + 0.4], [2.35, yR + 1]], S, TAS, 8); K.kubbe(D - RV / 2 - 0.3, z, 2.25, yR + 1, 1.6, { bol: 18, alem: 0.9 }); }
    K.yer(D - RV / 2, L - RV / 2, 0, () => { K.kutu(-RV / 2 - 0.4, RV / 2 - (dis ? 1 : 0), -RV / 2 - 0.4, RV / 2 - 1, yR, yR + 0.5, KR, TAS, KUR, KURSUN); K.donel(-0.3, -0.3, [[2.35, yR + 0.4], [2.35, yR + 1]], S, TAS, 8); K.kubbe(-0.3, -0.3, 2.25, yR + 1, 1.6, { bol: 18, alem: 0.9 }); });
  });
  sadirvan(K, u, v, 3.1, zem(u, v), KR);
}
function sadirvan(K, u, v, r, y, c) { K.yer(u, v, 0.3, () => { K.donel(0, 0, [[r * 0.62, y - 1], [r * 0.62, y + 1.6], [r * 0.66, y + 1.65], [r * 0.66, y + 1.8], [0.05, y + 1.9]], MERMER, TAS, 8); K.dort4(8, () => { K.donel(r, 0, [[0.26, y - 1], [0.2, y + 0.3], [0.18, y + 3], [0.32, y + 3.3]], MERMER, TAS, 8); }); K.donel(0, 0, [[r * 1.08, y + 3.3], [r * 1.08, y + 4.1], [r * 1.2, y + 4.2], [r * 1.2, y + 4.4]], c, TAS, 8); K.donel(0, 0, [[r * 0.5, y + 3.4], [r * 1.08, y + 3.3]], c, TAS, 8); K.kubbe(0, 0, r * 1.05, y + 4.4, r * 0.7, { bol: 24, alem: 1.2 }); }); }

// ---- Ayasofya ----
const PEMBE = [0.4, 0.225, 0.155], GRI = [0.36, 0.29, 0.22];
function ayasofya(K, iz) {
  const S = PEMBE, KK = [0.42, 0.32, 0.24]; K.prizma(iz, -7, 7.5, GRI, SIVA); iz.forEach((a, i) => { const b = iz[(i + 1) % iz.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 5) return; K.yer((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]) + PI / 2, () => K.sira(0, -L / 2 + 1, L / 2 - 1, 4.5, 2.6, 1.4, 2.9, GRI)); });
  for (const [u, v, r] of [[-28, -44, 4.4], [18, -46, 4.4], [-7, -42, 3], [-18, 52, 5.2], [45, 54, 4.6], [-44, 48, 4], [62, -26, 4.6], [54, 10, 3], [54, 24, 3]]) { K.kasnak(u, v, r, 7.3, 9.6, GRI, 8, { bol: 16, w: 0.9, t: SIVA }); K.kubbe(u, v, r, 9.6, r * 0.75, { bol: 24, alem: 1.4 }); }
  // narteks ve galeri katı
  K.kutu(-50, -39, -32, 36, 0, 15, S, SIVA, KUR, KURSUN); K.silme(-50, -39, -32, 36, 15.1, KK); K.kutu(-39, 47, -33, 37, 0, 21.5, S, SIVA, KUR, KURSUN); K.silme(-39, 47, -33, 37, 21.6, KK);
  K.yer(-50, 2, PI, () => { K.sira(0, -32, 32, 5, 9.4, 1.9, 3.6, S); for (const z of [-10.5, -3.6, 3.6, 10.5]) { K.kutu(0, 4.3, z - 1.2, z + 1.2, -7, 11, GRI); K.kutu(0, 2.6, z - 1.2, z + 1.2, 11, 13.2, GRI, TAS, KUR, KURSUN); } K.pencere(0.05, 0, 0, 3.4, 6, KK, { cam: [0.1, 0.05, 0.03], tur: SIVA, soveli: 0.5 }); });
  K.yer(-39, 2, PI, () => K.sira(0, -32, 32, 6, 16, 2.4, 3.8, S));
  for (const [a, D, z] of [[PI / 2, 37, -4], [-PI / 2, 33, 4], [0, 47, 2]]) K.yer(0, 0, a, () => { for (const y of [9.6, 15.4]) K.sira(D, z - 34, z + 34, 5.6, y, 2, 4, S); });
  // apsis
  K.donel(47, 1.8, [[8, -6], [8, 19]], S, SIVA, 6, 0, -PI / 2, PI / 2); K.donel(47, 1.8, [[8.6, 18.8], [8.6, 19.2], [3, 23.4], [0.1, 24]], KUR, KURSUN, 6, 24, -PI / 2, PI / 2); for (const a of [-PI / 3, 0, PI / 3]) K.yer(47, 1.8, a, () => { for (const y of [6.5, 12.6]) for (const z of [-2, 2]) K.pencere(6.95, z, y, 1.9, 4.2, S); });
  K.yer(6, 1.8, 0, () => {
    // kubbeyi taşıyan kare gövde
    K.kutu(-17.5, 17.5, -18.5, 18.5, 21, 40, S, SIVA, KUR, KURSUN); K.silme(-17.5, 17.5, -18.5, 18.5, 40.3, KK, 0.6, 0.9);
    for (const s of [1, -1]) K.yer(0, 0, s * PI / 2, () => {
      // büyük kemer duvarı: 7 + 5 pencere ve kemer kuşağı
      const n = 26, A = 15.2, Q = 16.6; for (let i = 0; i < n; i++) { const a = i / n * PI, b = (i + 1) / n * PI, p = (r, t, x) => [x, 23 + Math.sin(t) * r, -Math.cos(t) * r]; K.yuz([p(A, a, 19.6), p(A, b, 19.6), p(Q, b, 19.6), p(Q, a, 19.6)], [1, 0, 0], KK, SIVA); K.yuz([p(A, a, 19.6), p(A, b, 19.6), p(A, b, 18.5), p(A, a, 18.5)], [0, -Math.sin((a + b) / 2), Math.cos((a + b) / 2)], KK, SIVA); K.yuz([p(Q, a, 19.6), p(Q, b, 19.6), p(Q, b, 18.5), p(Q, a, 18.5)], [0, Math.sin((a + b) / 2), -Math.cos((a + b) / 2)], KUR, KURSUN); }
      for (let i = -3; i <= 3; i++) K.pencere(18.55, i * 3.7, 23.6, 2, 4.4, S); for (let i = -2; i <= 2; i++) K.pencere(18.55, i * 3.7, 29.6, 2.1, i ? 4.4 : 5.6, S);
      // dört dev payanda kulesi
      for (const z of [-1, 1]) { const a = z * 17.2, w = 3.7; K.kutu(18, 25, a - w, a + w, 0, 37.5, S, SIVA, KUR, KURSUN); K.silme(18, 25, a - w, a + w, 37.6, KK); K.kutu(25, 34.4, a - w, a + w, -7, 31.5, S, SIVA, KUR, KURSUN); K.silme(25, 34.4, a - w, a + w, 31.6, KK); K.kasnak(21.5, a, 2.2, 37.5, 39.6, S, 6, { bol: 12, w: 0.6, t: SIVA }); K.kubbe(21.5, a, 2.2, 39.6, 1.9, { bol: 16, alem: 1.2 }); K.yer(34.4, a, 0, () => { for (const y of [10, 17, 24]) K.pencere(0, 0, y, 1.1, 2.6, S); }); }
    });
    // doğuda ve batıda yarım kubbeler, yanlarında eksedralar
    for (const s of [0, PI]) K.yer(0, 0, s, () => { K.kasnak(17, 0, 15.4, 21, 26, S, 5, { a0: -PI / 2, a1: PI / 2, bol: 26, w: 2, t: SIVA }); K.kubbe(17, 0, 15.4, 26, 13.2, { a0: -PI / 2, a1: PI / 2, bol: 34 }); for (const z of [-1, 1]) { K.kasnak(23.5, z * 11, 7.6, 21, 22.6, S, 0, { bol: 24, t: SIVA }); K.kubbe(23.5, z * 11, 7.6, 22.6, 6.4, { bol: 26 }); } });
    // 40 pencereli, 40 kaburgalı ana kubbe
    K.donel(0, 0, [[18, 40], [18, 41], [17.3, 41.1]], KK, SIVA, 40); K.kasnak(0, 0, 16.6, 41, 45.4, KK, 40, { bol: 80, w: 1.2, t: SIVA, dis: 1.5 }); K.kubbe(0, 0, 16.5, 45.3, 10.3, { bol: 80, alem: 4.6 });
  });
  K.minare(-57, -30.5, 62, 2.35, 1, [0.38, 0.34, 0.275], { dip: -7, kaide: 0.3 }); K.minare(-57.5, 35, 62, 2.35, 1, [0.38, 0.34, 0.275], { dip: -7, kaide: 0.3 }); K.minare(57.5, -35.5, 60, 1.75, 1, [0.38, 0.35, 0.29], { dip: -7, kaide: 0.2 }); K.minare(49.5, 45.5, 60, 2.1, 1, [0.27, 0.125, 0.08], { t: TUGLA, dip: -7, kaide: 0.25 });
}

// ---- Galata Kulesi ----
function galataKulesi(K) {
  const S = [0.27, 0.22, 0.162], A = [0.37, 0.32, 0.25], R = 8.45;
  K.donel(0, 0, [[R + 0.45, -4], [R + 0.35, 2.5], [R + 0.1, 3], [R, 35.4]], S, MOLOZ, 48); K.donel(0, 0, [[R, 35.3], [R + 0.5, 35.9], [R + 0.5, 36.4], [R + 0.15, 36.7], [R + 0.15, 37.2]], A, TAS, 48);
  K.dort4(4, k => { for (const [y, h] of [[7, 1.5], [12.5, 1.6], [18, 1.6], [23.5, 1.8], [29.5, 2.2]]) { K.yer(0, 0, 0.22 + (y * 7 % 5) * 0.12, () => K.pencere(R * 0.997, 0, y, 0.75, h, S)); if (y > 20) K.yer(0, 0, 0.95, () => K.pencere(R * 0.997, 0, y + 1, 0.75, h, S)); } if (!k) { K.kutu(R - 0.5, R + 1.5, -2.2, 2.2, -4, 5.6, A); K.pencere(R + 1.5, 0, 0.5, 1.9, 3.7, A, { cam: [0.07, 0.04, 0.025], tur: SIVA, soveli: 0.35 }); for (let i = 0; i < 4; i++) K.kutu(R + 1.4, R + 2 + i * 0.4, -1.8 - i * 0.2, 1.8 + i * 0.2, -4, 0.45 - i * 0.18, MERMER); } });
  // kemerli kat, üstünde lokanta katı
  K.donel(0, 0, [[R - 0.9, 37], [R - 0.9, 43]], A, TAS, 48); K.dort4(14, () => { K.pencere(R - 0.92, 0, 37.6, 2.3, 4.3, A, { soveli: 0.3 }); K.yer(0, 0, PI / 14, () => { K.kutu(R - 1, R + 0.2, -0.62, 0.62, 37.1, 42.2, S, MOLOZ); }); });
  { const n = 14; K.dort4(n, () => { const h = Math.sin(PI / n) * R; K.revak(Math.cos(PI / n) * R + 0.05, -h, h, 1, 41, 43.2, A, { kal: 0.3, sutun: false }); }); }
  K.donel(0, 0, [[R + 0.1, 42.9], [R + 0.45, 43.2], [R + 0.45, 43.6], [R + 0.95, 44.1], [R + 0.95, 44.5], [6.3, 44.52]], A, TAS, 56);
  K.dort4(56, () => K.kutu(R + 0.1, R + 0.85, -0.16, 0.16, 43.3, 44.1, A)); // balkonun altındaki taş dişler
  const D = [0.035, 0.035, 0.035]; K.dort4(56, () => K.kutu(R + 0.78, R + 0.83, -0.025, 0.025, 44.5, 45.65, D, SIVA)); for (const y of [44.7, 45.6]) K.donel(0, 0, [[R + 0.77, y], [R + 0.85, y], [R + 0.85, y + 0.07], [R + 0.77, y + 0.07]], D, SIVA, 56);
  K.donel(0, 0, [[6.7, 44.5], [6.7, 47.7], [7.15, 47.9], [7.15, 48.2]], A, TAS, 48); K.dort4(16, () => K.pencere(6.68, 0, 44.7, 1.45, 2.5, A));
  K.donel(0, 0, [[7.5, 48.1], [7.45, 48.35], [6.3, 50.4], [4.4, 54.4], [2.3, 59], [0.35, 62.9], [0.12, 63.2]], KUR, KURSUN, 40, 40); K.dort4(4, () => K.yer(0, 0, 0.4, () => { K.kutu(4.4, 5.75, -0.6, 0.6, 51, 52.4, KUR, KURSUN); K.pencere(5.75, 0, 51.2, 0.7, 1, KUR); })); K.alem(0, 0, 63, 5);
}

// ---- türbe, çeşme, dikilitaş ----
function turbe(K, R) { const S = [0.42, 0.39, 0.335], h = 4.6 + R * 0.5, k = R * Math.cos(PI / 8); K.yer(0, 0, PI / 8, () => { K.donel(0, 0, [[R * 1.04, -4], [R * 1.04, 0.5], [R, 0.6], [R, h - 0.6], [R * 1.07, h - 0.3], [R * 1.07, h]], S, TAS, 8); K.donel(0, 0, [[R * 1.07, h], [R * 0.84, h + 0.7]], KUR, KURSUN, 8, 24); K.kasnak(0, 0, R * 0.83, h + 0.4, h + 1.4 + R * 0.16, S, 16, { bol: 32, w: 0.8 }); K.kubbe(0, 0, R * 0.82, h + 1.4 + R * 0.16, R * 0.7, { bol: 32, alem: 1 + R * 0.16 }); }); K.dort4(8, i => { const g = R * 0.2; for (const z of [-1, 1]) { if (i || R < 5) K.pencere(k, z * g, 1.2, Math.min(1.3, g * 1.1), h * 0.28, S, { duz: true }); K.pencere(k, z * g, h * 0.52, Math.min(1.2, g), h * 0.26, S); } }); K.revak(k + 2.4, -2.6, 2.6, 3, -2, 4.3, S); K.kutu(k, k + 3, -3, 3, 4.3, 4.7, S, TAS, KUR, KURSUN); K.pencere(k + 0.02, 0, 0, 1.5, 2.9, S, { cam: [0.1, 0.05, 0.025], tur: SIVA }); }
function almanCesmesi(K) { const S = MERMER, Y = [0.09, 0.24, 0.2]; K.donel(0, 0, [[5.4, -1.5], [5.4, 0.5], [5, 0.52], [5, 1], [4.6, 1.02]], S, TAS, 8); K.donel(0, 0, [[1.6, 1], [1.6, 2.1], [1.9, 2.2], [0.2, 2.5]], S, TAS, 8); K.dort4(8, () => K.donel(4, 0, [[0.42, 1], [0.27, 1.5], [0.25, 4.4], [0.5, 4.9]], [0.13, 0.17, 0.15], TAS, 10)); K.yer(0, 0, 0, () => K.dort4(8, () => K.yer(0, 0, PI / 8, () => { const h = Math.sin(PI / 8) * 4; K.revak(Math.cos(PI / 8) * 4, -h, h, 1, 4.8, 7.2, S, { kal: 0.4, sutun: false }); }))); K.donel(0, 0, [[4.4, 7.1], [4.8, 7.4], [4.8, 7.7]], S, TAS, 8); K.kubbe(0, 0, 4.3, 7.7, 4, { bol: 32, c: Y, alem: 1.8 }); }
function ahmetCesmesi(K) { const S = [0.55, 0.5, 0.42], w = 5; K.kutu(-w, w, -w, w, -2, 6.6, S, TAS, KUR, KURSUN); for (const x of [-1, 1]) for (const z of [-1, 1]) { K.donel(x * w, z * w, [[2.1, -2], [2.1, 6.6]], S, TAS, 16); K.yer(x * w, z * w, Math.atan2(z, x), () => { for (const a of [-0.8, 0, 0.8]) K.yer(0, 0, a, () => K.pencere(2.07, 0, 1.4, 1, 2.6, S, { cam: [0.35, 0.24, 0.08], tur: ALTIN })); }); } K.dort4(4, () => { K.pencere(w, 0, 0.4, 2.5, 4.4, S, { cam: [0.4, 0.38, 0.33], tur: TAS, soveli: 0.3 }); K.kutu(w, w + 0.7, -1.1, 1.1, 0, 0.9, MERMER); K.kutu(w + 0.02, w + 0.1, -2.4, 2.4, 5.3, 6, [0.03, 0.09, 0.075], SIVA); for (let i = -2; i <= 2; i++) K.kutu(w + 0.1, w + 0.13, i * 0.85 - 0.3, i * 0.85 + 0.3, 5.45, 5.85, ALT, ALTIN); }); const E = 9.6; K.kutu(-E, E, -E, E, 6.6, 6.85, [0.2, 0.1, 0.05], SIVA); K.dort4(4, () => K.yuz([[E, 6.85, -E], [E, 6.85, E], [4, 9, 4], [4, 9, -4]], [2.15, 5.6, 0], KUR, KURSUN, [[-E, 0], [E, 0], [4, 6], [-4, 6]])); K.kutu(-4, 4, -4, 4, 8.9, 9.05, KUR, KURSUN); for (const [x, z, r] of [[0, 0, 1.9], [-3.6, -3.6, 1.1], [3.6, -3.6, 1.1], [3.6, 3.6, 1.1], [-3.6, 3.6, 1.1]]) { K.donel(x, z, [[r, 8.2], [r, 9.9]], KUR, KURSUN, 8, 8); K.kubbe(x, z, r, 9.9, r, { bol: 16, alem: 1.4 }); } }
const kesik = (K, a, b, y0, y1, c, t) => K.dort4(4, () => K.yuz([[a, y0, -a], [a, y0, a], [b, y1, b], [b, y1, -b]], [1, 0.02, 0], c, t));
const MEYDAN = [
  [159.8, 1507.4, 2.1, K => { K.kutu(-3.2, 3.2, -3.2, 3.2, -2, 0.35, MERMER); K.kutu(-2.1, 2.1, -2.1, 2.1, 0.3, 2.9, MERMER); K.kutu(-1.65, 1.65, -1.65, 1.65, 2.9, 5.1, MERMER); for (const x of [-1, 1]) for (const z of [-1, 1]) K.kutu(x - 0.22, x + 0.22, z - 0.22, z + 0.22, 5.1, 5.6, [0.12, 0.1, 0.07], ALTIN); const G = [0.34, 0.225, 0.175]; K.kutu(-1.3, 1.3, -1.3, 1.3, 5.59, 5.6, G); kesik(K, 1.3, 0.95, 5.6, 23.8, G, YAZI); kesik(K, 0.95, 0.03, 23.8, 25.6, G, TAS); }],
  [112.9, 1565.4, 1.9, K => { const G = [0.4, 0.34, 0.265]; K.kutu(-2.7, 2.7, -2.7, 2.7, -2, 0.5, MERMER); K.kutu(-1.9, 1.9, -1.9, 1.9, 0.5, 3, MERMER); kesik(K, 1.65, 0.85, 3, 30.5, G, MOLOZ); kesik(K, 0.85, 0.1, 30.5, 32, G, MOLOZ); }],
  [135.4, 1536.6, 0.7, K => { const Y = [0.07, 0.13, 0.1]; K.donel(0, 0, [[1.9, -1], [1.9, 0.25], [0.2, 0.26]], MERMER, TAS, 20); for (let s = 0; s < 3; s++) { let e = null; for (let i = 0; i <= 90; i++) { const a = i * 0.42 + s * 2.094, r = 0.3 - i * 0.0014, p = [Math.cos(a) * r, 0.2 + i * 0.058, Math.sin(a) * r]; if (e) { const x = Math.hypot(p[0], p[2]) || 1, n = [p[0] / x, 0, p[2] / x], o = 0.17; K.yuz([[e[0] + n[0] * o, e[1] - 0.12, e[2] + n[2] * o], [p[0] + n[0] * o, p[1] - 0.12, p[2] + n[2] * o], [p[0] + n[0] * o, p[1] + 0.12, p[2] + n[2] * o], [e[0] + n[0] * o, e[1] + 0.12, e[2] + n[2] * o]], n, Y, KURSUN, [[0.3, 0], [0.7, 0], [0.7, 1], [0.3, 1]]); } e = p; } } }],
];

const merkez = p => { let x = 0, z = 0, A = 0; const n = p.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, c = p[i] * p[j + 1] - p[j] * p[i + 1]; A += c; x += (p[i] + p[j]) * c; z += (p[i + 1] + p[j + 1]) * c; } return { x: x / A / 3, z: z / A / 3, A: Math.abs(A / 2) }; };
function mesh(K, dk, x, y, z, a) { const m = new THREE.Mesh(K.geo(), malzeme(dk)); m.position.set(x, y, z); m.rotation.y = -a; m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(true); return m; }

export function simgeBina(h, b, dk) {
  const ad = b.ad || '', P = CAMI[ad], K = new Kutle(), kon = (x, z, a) => { const C = Math.cos(a), S = Math.sin(a); return (u, v) => [x + u * C - v * S, z + u * S + v * C]; };
  if (P) { const d = kon(...P.o, P.a), A = avluOlcu(P), y = h.zemin(...d(A.u, A.v)); selatin(K, P, (u, v) => h.zemin(...d(u, v)) - y); return mesh(K, dk, P.o[0], y, P.o[1], P.a); }
  if (ad === 'Ayasofya') { const a = 0.581, C = Math.cos(a), S = Math.sin(a), iz = []; for (let i = 0; i < b.p.length; i += 2) { const x = b.p[i] - 546, z = b.p[i + 1] - 1213; iz.push([x * C + z * S, -x * S + z * C]); } ayasofya(K, iz); return mesh(K, dk, 546, 42, 1213, a); }
  if (ad === 'Galata Kulesi') { const m = merkez(b.p); galataKulesi(K); return mesh(K, dk, m.x, h.zemin(m.x, m.z), m.z, 0.9); }
  const m = merkez(b.p), y = () => h.zemin(m.x, m.z) + 0.1, a = Math.atan2(b.p[3] - b.p[1], b.p[2] - b.p[0]);
  if (ad === 'Alman Çeşmesi') { almanCesmesi(K); return mesh(K, dk, m.x, y(), m.z, a); } if (ad === 'III. Ahmet Çeşmesi') { ahmetCesmesi(K); return mesh(K, dk, m.x, y(), m.z, a); }
  if (ad === 'Şadırvan') { K.yer(0, 0, 0, () => sadirvan(K, 0, 0, Math.sqrt(m.A / PI), 0, ST)); return mesh(K, dk, m.x, y(), m.z, a); }
  if (/Türbesi$/.test(ad) && !/Cami/.test(ad) && m.A > 45) { turbe(K, Math.min(9, Math.sqrt(m.A / PI) * 0.86)); return mesh(K, dk, m.x, y(), m.z, a); }
  return null;
}
export function meydanKur(h, dk) { const g = new THREE.Group(); for (const [x, z, , f] of MEYDAN) { const K = new Kutle(); f(K); g.add(mesh(K, dk, x, h.zemin(x, z), z, 0.99)); } return g; }

// Çarpışma: avlulu camilerde dış iz yerine kapıları açık duvarlar. Başka binada null döner.
export function simgeDuvar(b) {
  const P = CAMI[b.ad]; if (!P) return null; const C = Math.cos(P.a), S = Math.sin(P.a), l = [], n = (u, v) => [P.o[0] + u * C - v * S, P.o[1] + u * S + v * C], d = (u, v, U, V) => l.push([...n(u, v), ...n(U, V)]), kutu = (u0, u1, v0, v1) => { d(u0, v0, u1, v0); d(u1, v0, u1, v1); d(u1, v1, u0, v1); d(u0, v1, u0, v0); };
  const [u0, u1, v0, v1] = P.harim, A = avluOlcu(P); kutu(u0, u1, v0, v1); for (const [u, v, , r] of P.minare) kutu(u - r * 1.6, u + r * 1.6, v - r * 1.6, v + r * 1.6);
  const a0 = A.u - A.D, a1 = A.u + A.D, b0 = A.v - A.L, b1 = A.v + A.L; for (const s of [0, 1]) { const V = s ? b1 : b0, k = s ? -1 : 1, D = s ? 1 : -1; for (const [x, X] of [[a0, A.u - KAPI], [A.u + KAPI, a1]]) kutu(x, X, Math.min(V, V + k), Math.max(V, V + k)); for (const y of [-1, 1]) kutu(A.u + (y > 0 ? KAPI : -4.6), A.u + (y > 0 ? 4.6 : -KAPI), Math.min(V - D, V + D * 1.3), Math.max(V - D, V + D * 1.3)); }
  for (const [x, X] of [[b0, A.v - KAPI], [A.v + KAPI, b1]]) kutu(a0, a0 + 1, x, X); for (const y of [-1, 1]) kutu(a0 - 1.3, a0 + 1, A.v + (y > 0 ? KAPI : -4.6), A.v + (y > 0 ? 4.6 : -KAPI));
  const sut = (u, v) => kutu(u - 0.3, u + 0.3, v - 0.3, v + 0.3), DI = A.D - RV, LI = A.L - RV, nu = goz(DI * 2), nv = goz(LI * 2); for (let i = 0; i <= nu; i++) for (const s of [-1, 1]) sut(A.u - DI + DI * 2 * i / nu, A.v + s * LI); for (let i = 1; i < nv; i++) for (const s of [-1, 1]) sut(A.u + s * DI, A.v - LI + LI * 2 * i / nv); kutu(A.u - 2.4, A.u + 2.4, A.v - 2.4, A.v + 2.4);
  return l;
}
// Haritada camiye yapışık çizilmiş adsız merdiven ve kapı kutuları: caminin kendisi zaten kurulduğu için atılır
export function simgeTemizle(h) {
  h.binalar = h.binalar.filter(b => { if (CAMI[b.ad] || (b.ad && b.ad !== 'Şadırvan')) return true; const m = merkez(b.p); if (m.A > 220) return true; for (const P of Object.values(CAMI)) { const x = m.x - P.o[0], z = m.z - P.o[1], C = Math.cos(P.a), S = Math.sin(P.a), u = x * C + z * S, v = -x * S + z * C; if (u > P.avlu[0] - 7 && u < P.harim[1] + 4 && v > P.harim[2] - 7 && v < P.harim[3] + 7) return false; } return true; });
}
export const meydanDuvar = () => MEYDAN.flatMap(([x, z, r]) => { const c = [0.99, 0.99 + PI / 2, 0.99 + PI, 0.99 + PI * 1.5].map(a => [x + Math.cos(a + PI / 4) * r * 1.414, z + Math.sin(a + PI / 4) * r * 1.414]); return c.map((q, i) => [...q, ...c[(i + 1) % 4]]); });
