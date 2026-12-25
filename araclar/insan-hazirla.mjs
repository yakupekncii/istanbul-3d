// Microsoft Rocketbox (MIT) insanlarını oyunun biçimine çevirir.
// node araclar/insan-hazirla.mjs <fbx ve tga klasörü> <meshoptimizer yolu> <geçici klasör>   (Pillow kurulu python gerekir)
// Çıktı: public/model/insan/kalabalik.{json,bin}, public/model/insan/oyuncu.{json,bin}, public/doku/insan_*.webp
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {} }) }; globalThis.window = globalThis.self = globalThis;
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { pathToFileURL } from 'url';
const THREE = await import('three'), { FBXLoader } = await import('three/addons/loaders/FBXLoader.js'), { mergeVertices } = await import('three/addons/utils/BufferGeometryUtils.js');
const [, , D, MO, TMP] = process.argv, { MeshoptSimplifier: BAS } = await import(pathToFileURL(MO).href); await BAS.ready; console.warn = () => {};
const oku = f => { const b = fs.readFileSync(path.join(D, f)); return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); };
const KIM = { kapali: ['Female_Adult_06', 'f202', 'f'], ceketli: ['Female_Adult_05', 'f005', 'f'], hirkali: ['Female_Adult_09', 'f009', 'f'], kazakli: ['Male_Adult_02', 'm003', 'm'], paltolu: ['Male_Adult_03', 'm004', 'm'], yelekli: ['Male_Adult_05', 'm009', 'm'], gomlekli: ['Male_Adult_14', 'm012', 'm'],
  sortlu: ['Female_Party_01', 'f010', 'f'], miniEtekli: ['Female_Party_02', 'f022', 'f'], pembeli: ['Female_Adult_01', 'f001', 'f'], etekli: ['Female_Adult_02', 'f002', 'f'], askili: ['Female_Adult_03', 'f003', 'f'], tisortlu: ['Female_Adult_08', 'f008', 'f'], elbiseli: ['Female_Adult_11', 'f011', 'f'], yesilli: ['Female_Adult_17', 'f006', 'f'], turistSort: ['Male_Adult_01', 'm002', 'm'], turistTisort: ['Male_Adult_16', 'm019', 'm'] }, OYUNCU = ['Male_Adult_07', 'm013', 'm'];
const klipler = {}, klip = ad => klipler[ad] ||= oku(ad + '.max.fbx').animations[0];
const YUZ = /Eyebrow|Nose|Eye|Jaw|Lip|Mouth|Tongue|Masseter|Caninus|Cheek|lip$/i;
const parca = () => { const l = []; let o = 0; return { l, yaz(a) { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), d = (4 - b.length % 4) % 4, r = [o, a.length]; l.push(b, Buffer.alloc(d)); o += b.length + d; return r; } }; };
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
function nisan(k, c, hedef) { k.updateWorldMatrix(true, true); const a = k.getWorldPosition(V()), b = c.getWorldPosition(V()), q = Q().setFromUnitVectors(b.sub(a).normalize(), hedef.clone().sub(a).normalize()), w = k.getWorldQuaternion(Q()).premultiply(q), p = k.parent.getWorldQuaternion(Q()); k.quaternion.copy(p.invert().multiply(w)); k.updateMatrixWorld(true); }
function kol(B, s, hedef, dis) { const u = B[`Bip01_${s}_UpperArm`], d = B[`Bip01_${s}_Forearm`], e = B[`Bip01_${s}_Hand`]; u.updateWorldMatrix(true, true); const P = u.getWorldPosition(V()), a = P.distanceTo(d.getWorldPosition(V())), b = d.getWorldPosition(V()).distanceTo(e.getWorldPosition(V())), X = hedef.clone().sub(P), L = Math.min(X.length(), (a + b) * 0.985); X.normalize(); const c = (a * a + L * L - b * b) / (2 * a * L), k = dis.clone().addScaledVector(X, -dis.dot(X)).normalize(); nisan(u, d, P.clone().addScaledVector(X, a * c).addScaledVector(k, a * Math.sqrt(Math.max(0, 1 - c * c)))); nisan(d, e, hedef); }
const v3 = (x, y, z) => new THREE.Vector3(x, y, z).multiplyScalar(100);
const olta = (B, f) => { const s = Math.sin(f * 6.283) * 0.015; kol(B, 'R', v3(-0.03, 0.99 + s, 0.33), v3(-1, -0.8, -0.3)); kol(B, 'L', v3(0.05, 1.13 + s, 0.5), v3(1, -1, 0)); B.Bip01_Head.rotateZ(-0.14); };
// rehber: sağ el havada, bayrak direğini tutar
const bayrak = B => kol(B, 'R', v3(-0.27, 1.8, 0.16), v3(-1, -0.4, -0.2));
function modelOku([ad]) {
  const kok = oku(ad + '.fbx'); let m; const B = {}; kok.traverse(o => { if (o.isSkinnedMesh) m = o; if (o.isBone) B[o.name] = o; }); let g = m.geometry; const n = g.attributes.position.count, tur = new Float32Array(n), mt = [].concat(m.material).map(q => /_head/.test(q.name) ? 1 : /_opacity/.test(q.name) ? 2 : 0); for (const { start, count, materialIndex } of g.groups) for (let i = start; i < start + count; i++) tur[i] = mt[materialIndex];
  g.setAttribute('tur', new THREE.BufferAttribute(tur, 1)); g.clearGroups(); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'tur', 'skinIndex', 'skinWeight'].includes(a)) g.deleteAttribute(a); g = mergeVertices(g, 1e-4);
  const bas = m.skeleton.bones.findIndex(b => b.name === 'Bip01_Head'), si = g.attributes.skinIndex, sw = g.attributes.skinWeight; for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) { const b = m.skeleton.bones[si.getComponent(i, k)]; if (!b || sw.getComponent(i, k) < 1e-4) si.setComponent(i, k, bas); else if (YUZ.test(b.name)) si.setComponent(i, k, bas); }
  const bagla = new Map(Object.values(B).map(b => [b, [b.position.clone(), b.quaternion.clone()]])); return { kok, m, g, B, bagla };
}
function poz({ kok, B, bagla }, c, t, ek, f, kay = 0) { // klibin t anındaki duruşu
  for (const [b, [p, q]] of bagla) { b.position.copy(p); b.quaternion.copy(q); }
  for (const tr of c.tracks) { const [ad, oz] = tr.name.split('.'), b = B[ad]; if (!b || YUZ.test(ad)) continue; if (oz === 'quaternion') { const i = tr.createInterpolant(); b.quaternion.fromArray(i.evaluate(t)).normalize(); } else if (ad === 'Bip01' && oz === 'position') { const y = tr.createInterpolant().evaluate(t)[1]; b.position.set(0, y + kay, 0); } }
  kok.updateMatrixWorld(true); ek?.(B, f); kok.updateMatrixWorld(true);
}
const yurHiz = (c, D0) => { const tr = c.tracks.find(t => t.name === 'Bip01.position'), k = tr.values.length; return Math.hypot(tr.values[k - 3] - tr.values[0], tr.values[k - 1] - tr.values[2]) / 100 / D0; };
const kemikMat = (m, i, o) => o.multiplyMatrices(m.skeleton.bones[i].matrixWorld, m.skeleton.boneInverses[i]).multiply(m.bindMatrix);
function enAlt({ m, g }) { const p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, M = m.skeleton.bones.map((_, i) => kemikMat(m, i, new THREE.Matrix4())), v = V(), t = V(); let y = 1e9; for (let i = 0; i < p.count; i += 3) { t.set(0, 0, 0); for (let k = 0; k < 4; k++) t.addScaledVector(v.fromBufferAttribute(p, i).applyMatrix4(M[si.getComponent(i, k)]), sw.getComponent(i, k)); y = Math.min(y, t.y); } return y; }
function geoYaz(M, Y, atlasOran, basit) {
  const { g, m } = M, n = g.attributes.position.count, p = g.attributes.position, nr = g.attributes.normal, u = g.attributes.uv, tur = g.attributes.tur, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, uv = new Uint16Array(n * 2), gi = new Uint8Array(n), hucre = atlasOran; let tas = 0;
  const bm = new THREE.Matrix4(); for (let i = 0; i < n; i++) { let [a, b] = [u.getX(i), 1 - u.getY(i)]; if (a < -0.01 || a > 1.01 || b < -0.01 || b > 1.01) tas++; a = Math.min(1, Math.max(0, a - (a > 1.01 ? Math.floor(a) : 0))); b = Math.min(1, Math.max(0, b)); const [x, y, w, h] = hucre[tur.getX(i)]; uv[i * 2] = Math.round((x + a * w) * 65535); uv[i * 2 + 1] = Math.round((y + b * h) * 65535);
    let en = 0, k = 0; for (let q = 0; q < 4; q++) if (sw.getComponent(i, q) > en) { en = sw.getComponent(i, q); k = si.getComponent(i, q); } const ad = m.skeleton.bones[k].name; gi[i] = tur.getX(i) || /Hand|Finger|Head/.test(ad) ? (tur.getX(i) === 2 ? 3 : 0) : /Thigh|Calf|Foot|Toe|Pelvis/.test(ad) ? (/Foot|Toe/.test(ad) ? 4 : 1) : 2; } void bm;
  { // ceket eteği pantolon sayılmasın: her kumaş parçası (bağlı üçgen adası) çoğunluğun sınıfını alır
    const ata = Int32Array.from({ length: n }, (_, i) => i), bul = i => { while (ata[i] !== i) i = ata[i] = ata[ata[i]]; return i; }, ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { ata[bul(ix[i])] = bul(ix[i + 1]); ata[bul(ix[i + 1])] = bul(ix[i + 2]); }
    const oy = new Map(); for (let i = 0; i < n; i++) if (gi[i] === 1 || gi[i] === 2) { const k = bul(i), o = oy.get(k) || oy.set(k, [0, 0, 0]).get(k); o[gi[i]]++; } for (let i = 0; i < n; i++) if (gi[i] === 1 || gi[i] === 2) { const o = oy.get(bul(i)); gi[i] = o[2] >= o[1] ? 2 : 1; } console.log('  parça', oy.size);
  }
  const I = new Uint32Array(g.index.array), P = new Float32Array(p.array), lod = [I]; if (basit) for (const [hedef, hata] of [[2100, 0.03], [620, 0.12]]) lod.push(BAS.simplify(I, P, 3, hedef * 3, hata, [])[0]);
  const s8 = new Uint8Array(n * 4), w8 = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i++) { s8[i] = si.array[i]; w8[i] = Math.round(sw.array[i] * 255); }
  console.log('  köşe', n, 'üçgen', lod.map(l => l.length / 3).join('/'), 'taşan uv', tas); return { n, p: Y.yaz(new Float32Array(p.array)), nr: Y.yaz(Int8Array.from({ length: n * 4 }, (_, i) => i % 4 === 3 ? 0 : Math.round(nr.array[(i >> 2) * 3 + i % 4] * 127))), uv: Y.yaz(uv), gi: Y.yaz(gi), si: Y.yaz(s8), sw: Y.yaz(w8), lod: lod.map(l => Y.yaz(Uint16Array.from(l))) };
}
const atlas = (kod, dosya, govde, kucuk) => execFileSync('python', ['-I', '-c', `
import sys,os
from PIL import Image,ImageFilter
D,k,o,G,K=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5])
im=Image.new('RGBA',(G+K,G),(0,0,0,255))
im.paste(Image.open(f'{D}/{k}_body_color.tga').convert('RGB').resize((G,G),Image.LANCZOS),(0,0))
im.paste(Image.open(f'{D}/{k}_head_color.tga').convert('RGB').resize((K,K),Image.LANCZOS),(G,0))
f=f'{D}/{k}_opacity_color.tga'
if os.path.exists(f): im.paste(Image.open(f).convert('RGBA').resize((K,K),Image.LANCZOS),(G,G//2))
im.save(o,quality=88,method=6,exact=True)`, D, kod, dosya, String(govde), String(kucuk)]);
const HUC = (G, K) => { const W = G + K; return [[0, 0, G / W, 1], [G / W, 0, K / W, K / G], [G / W, 0.5, K / W, K / G]]; };
// Kalabalık: her hareketin kemik matrisleri kare kare yazılır
const HARS = { yuru: 32, dur: 24, balik: 24, otur: 16, tel: 24, bayrak: 32, bayrakDur: 24 }, BALIKCI = ['kazakli', 'paltolu', 'yelekli', 'gomlekli'], Y = parca(), json = { tip: [] };
for (const [ad, k] of Object.entries(KIM)) {
  const M = modelOku(k), kd = k[2] === 'f', HAR = ['yuru', 'dur', 'otur', 'tel', ...(BALIKCI.includes(ad) ? ['balik'] : []), ...(ad === 'hirkali' ? ['bayrak', 'bayrakDur'] : [])].map(a => [a, HARS[a]]), har = {}; let sat = 0; for (const [a, c] of HAR) { har[a] = [sat, c]; sat += c; }
  const S = { yuru: [klip(kd ? 'f_walk_neutral_01' : 'm_walk_neutral')], dur: [klip(kd ? 'f_idle_neutral_01' : 'm_idle_neutral_01')], balik: [klip('m_idle_neutral_02'), olta, 12], otur: [klip('m_sit_chair_idle_neutral_01'), null, 12], tel: [klip('m_cell_phone_talk_01'), null, 14] }; S.bayrak = [S.yuru[0], bayrak]; S.bayrakDur = [S.dur[0], bayrak]; console.log(ad); const nb = M.m.skeleton.bones.length, mat = new Float32Array(sat * nb * 12), o4 = new THREE.Matrix4();
  for (const [h, c] of HAR) { const [kl, ek, sure = kl.duration] = S[h], [s0] = har[h]; let alt = 1e9; for (let i = 0; i < c; i += 4) { poz(M, kl, i / c * sure, ek, i / c); alt = Math.min(alt, enAlt(M)); } for (let i = 0; i < c; i++) { poz(M, kl, i / c * sure, null, i / c, -alt); ek?.(M.B, i / c); M.kok.updateMatrixWorld(true); for (let b = 0; b < nb; b++) { const e = kemikMat(M.m, b, o4).elements, q = ((s0 + i) * nb + b) * 12; for (let r = 0; r < 3; r++) for (let s = 0; s < 4; s++) mat[q + r * 4 + s] = e[s * 4 + r] * 0.01; } } }
  const hz = yurHiz(S.yuru[0], S.yuru[0].duration); atlas(k[1], `public/doku/insan_${ad}.webp`, 1024, 512); json.tip.push({ ad, kadin: kd, har, satir: sat, adim: +(hz * S.yuru[0].duration).toFixed(3), nb, mat: Y.yaz(mat), ...geoYaz(M, Y, HUC(1024, 512), true) }); console.log('  yürüyüş', hz.toFixed(2), 'm/sn');
}
fs.writeFileSync('public/model/insan/kalabalik.bin', Buffer.concat(Y.l)); fs.writeFileSync('public/model/insan/kalabalik.json', JSON.stringify(json));
{ // oyuncu: iskelet ve klipler ayrı, hareketler oyunda birbirine karışır
  const M = modelOku(OYUNCU), O = parca(), bn = M.m.skeleton.bones, sira = []; M.kok.traverse(o => { if (o.isBone) sira.push(o); }); const no = new Map(sira.map((b, i) => [b, i])), K = { dur: 'm_idle_neutral_01', yuru: 'm_walk_neutral', kos: 'm_run_slow_01', depar: 'm_run_fast_01' }, kl = {}; console.log('oyuncu');
  for (const [ad, f] of Object.entries(K)) { const c = klip(f), n = Math.round(c.duration * 30); let alt = 1e9; for (let i = 0; i < n; i += 3) { poz(M, c, i / n * c.duration); alt = Math.min(alt, enAlt(M)); } const q = new Float32Array((n + 1) * sira.length * 4), p = new Float32Array((n + 1) * 3); for (let i = 0; i <= n; i++) { poz(M, c, (i % n) / n * c.duration, null, 0, ad === 'kos' || ad === 'depar' ? -alt : -alt); sira.forEach((b, s) => b.quaternion.toArray(q, (i * sira.length + s) * 4)); M.B.Bip01.position.toArray(p, i * 3); } kl[ad] = { sure: c.duration, n: n + 1, q: O.yaz(q), p: O.yaz(p), hiz: +yurHiz(c, c.duration).toFixed(2) }; console.log('  ', ad, kl[ad].hiz, c.duration.toFixed(2)); }
  for (const [b, [p, q]] of M.bagla) { b.position.copy(p); b.quaternion.copy(q); } atlas(OYUNCU[1], 'public/doku/insan_oyuncu.webp', 2048, 1024);
  fs.writeFileSync('public/model/insan/oyuncu.json', JSON.stringify({ kemik: sira.map(b => ({ ad: b.name, ust: no.has(b.parent) ? no.get(b.parent) : -1, p: b.position.toArray(), q: b.quaternion.toArray() })), deri: bn.map(b => no.get(b)), ters: O.yaz(Float32Array.from(M.m.skeleton.boneInverses.flatMap(x => x.toArray()))), bagla: M.m.bindMatrix.toArray(), klip: kl, ...geoYaz(M, O, HUC(2048, 1024), false) })); fs.writeFileSync('public/model/insan/oyuncu.bin', Buffer.concat(O.l));
}
