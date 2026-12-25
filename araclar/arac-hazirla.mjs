// Sketchfab "Generic passenger car pack" (Comrade1280, CC-BY 4.0) GLB dosyasını oyunun araç biçimine çevirir.
// node araclar/arac-hazirla.mjs <paket.glb> <geçici klasör>   (Pillow kurulu python gerekir)
// Çıktı: public/model/araclar.json + araclar.bin (geometri), public/doku/arac_*.webp (kaplama)
// Gövde kaplaması: R gölge/gri ton, G boya maskesi, B metal. Böylece her araç oyunda istenen renge boyanır.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const [, , glb, tmp] = process.argv, b = fs.readFileSync(glb), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n), N = 1024;
const TIP = { sedan: ['Sedan Body', 0.95], hatch: ['Hatchback Body', 0.95], kucuk: ['Compact Body', 1.08], suv: ['SUV Body', 0.9], steysin: ['Wagon Body', 0.95], minivan: ['minivan body', 0.92] };
const carp = (a, c) => { const o = Array(16).fill(0); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) for (let q = 0; q < 4; q++) o[i * 4 + k] += a[q * 4 + k] * c[i * 4 + q]; return o; };
const oku = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], K = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], B = T.BYTES_PER_ELEMENT, st = v.byteStride || K * B, o = new T(a.count * K), of = (v.byteOffset || 0) + (a.byteOffset || 0), f = { 5126: 'readFloatLE', 5125: 'readUInt32LE', 5123: 'readUInt16LE' }[a.componentType]; for (let q = 0; q < a.count; q++) for (let k = 0; k < K; k++) o[q * K + k] = bin[f](of + q * st + k * B); return o; };
const res = t => { const im = j.images[j.textures[t].source], v = j.bufferViews[im.bufferView], y = path.join(tmp, `t${t}${im.mimeType.includes('png') ? '.png' : '.jpg'}`); fs.writeFileSync(y, bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); return y; };
const py = (k, ...a) => execFileSync('python', ['-I', '-c', k, ...a]);
const ham = (t, B = N) => { const o = path.join(tmp, `t${t}.raw`); py("import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert('RGB').resize((int(sys.argv[3]),)*2,Image.LANCZOS);open(sys.argv[2],'wb').write(i.tobytes())", res(t), o, String(B)); return fs.readFileSync(o); };
const optik = ham(6, 512), ornek = (u, v) => { const x = Math.floor(((u % 1) + 1) % 1 * 511), y = Math.floor(((v % 1) + 1) % 1 * 511), o = (y * 512 + x) * 3; return [optik[o], optik[o + 1], optik[o + 2]]; };
const atlas = Buffer.alloc(N * 4 * N * 2 * 3), koyAt = (h, c) => { const X = h % 4 * N, Y = (h >> 2) * N; for (let y = 0; y < N; y++) c.copy(atlas, ((Y + y) * N * 4 + X) * 3, y * N * 3, (y + 1) * N * 3); };
function kutuBul(a, R) { for (let g = 0; g < 2; g++) for (const [s, t] of [[1, N], [N, 1]]) for (let l = 0; l < N; l++) { const sat = new Float32Array(N); for (let i = 0; i < N; i++) sat[i] = a[l * t + i * s]; let top = 0; for (let i = -R; i <= R; i++) top += sat[Math.max(0, Math.min(N - 1, i))]; for (let i = 0; i < N; i++) { a[l * t + i * s] = top / (2 * R + 1); top += sat[Math.min(N - 1, i + R + 1)] - sat[Math.max(0, i - R)]; } } return a; }
const P = 255, yum = (a, c, x) => { x = Math.max(0, Math.min(1, (x - a) / (c - a))); return x * x * (3 - 2 * x); };
function govdeDoku(m, ad) {
  const p = j.materials[m].pbrMetallicRoughness, c = ham(p.baseColorTexture.index), r = ham(p.metallicRoughnessTexture.index), L = new Float32Array(N * N), M = new Float32Array(N * N), o = Buffer.alloc(N * N * 3);
  for (let i = 0; i < N * N; i++) { const [x, y, z] = c.subarray(i * 3, i * 3 + 3), mx = Math.max(x, y, z), mn = Math.min(x, y, z), kaba = r[i * 3 + 1] / P, met = r[i * 3 + 2] / P; L[i] = ad === 'kucuk' ? y / P : mx / P; M[i] = ad === 'suv' ? (kaba < 0.3 && met < 0.2 ? 1 : 0) : yum(0.2, 0.45, (mx - mn) / Math.max(24, mx)); }
  const boyali = [...L].filter((v, i) => M[i] > 0.9).sort((q, w) => q - w), ust = boyali[Math.floor(boyali.length * 0.97)], A = kutuBul(L.map((v, i) => v * M[i]), 26), W = kutuBul(M.slice(), 26);
  for (let i = 0; i < N * N; i++) { const yer = L[i] / Math.max(0.01, A[i] / Math.max(0.02, W[i])), gol = Math.min(1, yer) ** 1.3 * Math.min(1, A[i] / Math.max(0.02, W[i]) / ust) ** 0.3; o[i * 3] = Math.round(P * (M[i] * gol + (1 - M[i]) * Math.min(1, Math.max(...c.subarray(i * 3, i * 3 + 3)) / P))); o[i * 3 + 1] = Math.round(P * M[i]); o[i * 3 + 2] = Math.round((1 - M[i]) * r[i * 3 + 2]); }
  console.log(ad, 'boya oranı', (boyali.length / N / N).toFixed(2), 'üst ton', ust.toFixed(2)); return o;
}
function tekerDoku(m) { const p = j.materials[m].pbrMetallicRoughness, c = ham(p.baseColorTexture.index), o = Buffer.alloc(N * N * 3); for (let i = 0; i < N * N; i++) { const g = Math.max(...c.subarray(i * 3, i * 3 + 3)); o[i * 3] = g; o[i * 3 + 2] = Math.round(P * yum(45, 100, g)); } return o; }
const ust = {}; j.nodes.forEach((d, i) => (d.children || []).forEach(c => ust[c] = i));
const parca = [], yaz = a => { const o = parca.reduce((s, q) => s + q.length, 0); let q = Buffer.from(a.buffer, a.byteOffset, a.byteLength); if (q.length % 4) q = Buffer.concat([q, Buffer.alloc(4 - q.length % 4)]); parca.push(q); return [o, a.length]; };
// q: köşe listesi {p,n,u,tur,y}. tur 0 gövde kaplaması, 2 cam, 5 optik
const paketle = (l, I) => { let en = 0; for (const v of l) for (const x of v.p) en = Math.max(en, Math.abs(x)); return { en, p: yaz(Int16Array.from(l.flatMap(v => v.p.map(x => Math.round(x / en * 32767))))), n: yaz(Int8Array.from(l.flatMap(v => [...v.n.map(x => Math.round(Math.max(-1, Math.min(1, x)) * 127)), 0]))), u: yaz(Uint16Array.from(l.flatMap(v => v.u.map(x => Math.round(Math.max(0, Math.min(1, x)) * 65535))))), t: yaz(Int8Array.from(l.flatMap(v => [v.tur, v.y]))), i: yaz(Uint16Array.from(I)) }; };
const meta = { tip: {}, teker: [] }, tekerHucre = new Map(); let hucre = 0;
for (const [ad, [dugum, k0]] of Object.entries(TIP)) {
  const bi = j.nodes.findIndex(d => d.name === dugum), kok = j.nodes[bi], G = kok.matrix, olc = k0 / 1000, l = [], I = [], bol = f => j.nodes[kok.children.find(c => f.test(j.nodes[c].name))].mesh, ps = m => j.meshes[m].primitives[0];
  // stop lambası kırmızıdır: hangi uç arka, ondan anla
  const op = ps(bol(/Optics/)), oP = oku(op.attributes.POSITION), oU = oku(op.attributes.TEXCOORD_0); let kir = 0, ksay = 0; for (let i = 0; i < oP.length / 3; i++) { const [r, g] = ornek(oU[i * 2], oU[i * 2 + 1]); if (r > 90 && g < r * 0.35) { kir += oP[i * 3 + 1]; ksay++; } } const on = kir > 0 ? -1 : 1;
  const cev = (x, y, z) => on > 0 ? [-x, z, y] : [x, z, -y], h = hucre++; koyAt(h, govdeDoku(ps(bol(/_Body_/)).material, ad));
  let mnz = 9, mxz = -9, gen = 0, yuk = 0, tas = 0;
  for (const [f, tur] of [[/_Body_/, 0], [/Glass/, 2], [/Optics/, 5]]) { const p = ps(bol(f)), A = oku(p.attributes.POSITION), B = oku(p.attributes.NORMAL), U = oku(p.attributes.TEXCOORD_0), o = l.length; for (let i = 0; i < A.length / 3; i++) { const v = cev(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]).map(x => x * olc); let u = [U[i * 2], U[i * 2 + 1]]; if (tur === 0) { if (u[0] < -0.001 || u[0] > 1.001 || u[1] < -0.001 || u[1] > 1.001) tas++; u = [(h % 4 + u[0]) / 4, ((h >> 2) + u[1]) / 2]; mnz = Math.min(mnz, v[2]); mxz = Math.max(mxz, v[2]); yuk = Math.max(yuk, v[1]); } l.push({ p: v, n: cev(B[i * 3], B[i * 3 + 1], B[i * 3 + 2]), u, tur, y: v[2] > 0 ? 1 : -1 }); } for (const q of oku(p.indices)) I.push(o + q); }
  const kay = (mnz + mxz) / 2; for (const v of l) v.p[2] -= kay;
  // ayna hariç yarı genişlik: kapı kolu hizasında
  for (const v of l) if (v.tur === 0 && v.p[1] < yuk * 0.52 && Math.abs(v.p[2]) < 1.2) gen = Math.max(gen, Math.abs(v.p[0]));
  // kendi tekerlekleri: gövdenin kendi takımında en yakın dördü
  const tk = j.nodes.map((d, i) => [d, i]).filter(([d]) => /^Wheel/.test(d.name) && d.matrix).map(([d]) => { const [dx, dy, dz] = [12, 13, 14].map(q => d.matrix[q] - G[q]), yer = [0, 1, 2].map(s => dx * G[s * 4] + dy * G[s * 4 + 1] + dz * G[s * 4 + 2]), v = cev(...yer).map(x => x * olc); v[2] -= kay; return { d, v, u: Math.hypot(...v) }; }).sort((a, c) => a.u - c.u).slice(0, 4);
  const onT = tk.filter(t => t.v[2] > 0), ar = tk.filter(t => t.v[2] < 0), ort = (a, i) => a.reduce((s, t) => s + Math.abs(t.v[i]), 0) / a.length;
  let sec = null, r = 0; for (const t of tk) { const m = j.nodes[t.d.children[0]].mesh, p = ps(m), A = j.accessors[p.attributes.POSITION]; r = Math.max(r, A.max[1] * olc); if (Math.abs(A.max[0]) >= Math.abs(A.min[0]) - 0.01 && !sec) sec = { p }; }
  const ka = sec.p.material, dk = j.materials[ka].pbrMetallicRoughness.baseColorTexture.index, buTek = dk === 13 || dk === 2 || dk === 15 ? 'B' : 'A'; if (!tekerHucre.has(buTek)) tekerHucre.set(buTek, null);
  meta.tip[ad] = { L: +(mxz - mnz).toFixed(3), W: +(gen * 2).toFixed(3), H: +yuk.toFixed(3), aks: [-ort(ar, 2), ort(onT, 2)].map(x => +x.toFixed(3)), r: +r.toFixed(3), iz: +ort(tk, 0).toFixed(3), tek: buTek === 'A' ? 0 : 1, ...paketle(l, I) }; console.log(ad, { ...meta.tip[ad], p: 0, n: 0, u: 0, t: 0, i: I.length / 3 }, 'ön', on, 'taşan uv', tas);
}
for (const [i, dug] of [['A', 'Wheel_A'], ['B', 'Wheel_B']].entries()) { // yarıçap 1'e ölçekli, dışa bakan yüz +x
  const d = j.nodes.find(q => q.name === dug[1]), p = j.meshes[j.nodes[d.children[0]].mesh].primitives[0], A = oku(p.attributes.POSITION), B = oku(p.attributes.NORMAL), U = oku(p.attributes.TEXCOORD_0), R = j.accessors[p.attributes.POSITION].max[1], h = 6 + i, l = []; koyAt(h, tekerDoku(p.material));
  // jantın yüzü kaplamada daire: hangi yöne bakıyorsa dış odur
  let d0 = 0; for (let q = 0; q < A.length / 3; q++) if (Math.hypot(A[q * 3 + 1], A[q * 3 + 2]) < R * 0.55) d0 += B[q * 3]; const s = d0 < 0 ? -1 : 1; console.log(dug[0], 'dış yön', s, 'yarıçap', R);
  for (let q = 0; q < A.length / 3; q++) l.push({ p: [s * A[q * 3] / R, A[q * 3 + 2] / R, s * A[q * 3 + 1] / -R].map((x, k) => k === 2 ? -x * -1 : x), n: [s * B[q * 3], B[q * 3 + 2], -s * B[q * 3 + 1]], u: [(h % 4 + U[q * 2]) / 4, ((h >> 2) + U[q * 2 + 1]) / 2], tur: 0, y: 0 }); meta.teker.push(paketle(l, oku(p.indices)));
}
fs.writeFileSync('public/model/araclar.bin', Buffer.concat(parca)); fs.writeFileSync('public/model/araclar.json', JSON.stringify(meta));
fs.writeFileSync(path.join(tmp, 'atlas.raw'), atlas);
py("import sys;from PIL import Image;Image.frombytes('RGB',(4096,2048),open(sys.argv[1],'rb').read()).save('public/doku/arac_govde.webp',quality=90,method=6);Image.open(sys.argv[2]).convert('RGB').save('public/doku/arac_optik.webp',quality=90,method=6)", path.join(tmp, 'atlas.raw'), res(6));
