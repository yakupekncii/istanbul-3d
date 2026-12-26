// Sokak cephelerinin malzemesi. Pencere ve dükkân boşlukları ışın hesabıyla gerçekten içeri girer:
// geometri düz duvardır, kenar yüzü (tereke), çerçeve, perde ve arkadaki oda pikselde bulunur.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, normalWorldGeometry, positionWorld, cameraPosition, cross, normalize, vec2, vec3, mix, hash, floor, fract, step, transformNormalToView, abs, exp, sin, sign, sqrt, mx_noise_float, max, min, mod, fwidth, smoothstep, float, uniformArray, select, dot } from 'three/tsl';
import { DUVAR_ORT } from './foto.js';
import { K } from './dokular.js';
import { gece, lamba, sokakIsigi } from './ortak.js';

// Boşluk türleri. Ölçüler 3,2 m kata göre metre; w eksiyse aksın tamamından o kadar dar.
// [en, boy, alttan, kemer 0-1 | söve, bölme, yatay kayıt, derinlik | içerik (0 oda, 1 kapı/kepenk, 2 vitrin, 3 camsız), çerçeve]
export const TIP = {
  KOR: [0, 0, 0, 0, 0, 1, 0, 0.1, 0, 0], DAR: [1.1, 1.75, 0.9, 0, 0.13, 2, 0.72, 0.17, 0, 0.06], BASIK: [1.1, 1.9, 0.82, 0.36, 0.15, 2, 0.7, 0.2, 0, 0.06],
  YARIM: [1.15, 2.3, 0.62, 1, 0.18, 2, 0.72, 0.25, 0, 0.065], UZUN: [1.15, 2.1, 0.56, 0, 0.17, 2, 0.72, 0.25, 0, 0.065], KAPILI: [1.2, 2.45, 0.1, 0, 0.15, 2, 0.76, 0.24, 0, 0.07],
  GENIS: [1.95, 1.42, 0.95, 0, 0, 3, 0, 0.13, 0, 0.055], ORTA: [1.45, 1.4, 0.95, 0, 0, 2, 0, 0.13, 0, 0.055], BALKAPI: [2.1, 2.2, 0.1, 0, 0, 3, 0, 0.14, 0, 0.06],
  AHSAP: [0.92, 1.8, 0.72, 0, 0.11, 1, 0.52, 0.08, 0, 0.05], SERIT: [-0.24, 1.65, 0.95, 0, 0, 3, 0, 0.12, 0, 0.05], PERDE: [-0.07, 3.13, 0.035, 0, 0, 2, 0.3, 0.05, 0, 0.03],
  KUCUK: [0.85, 1.1, 1.12, 0, 0.1, 2, 0, 0.18, 0, 0.055], YAN: [0.5, 1.75, 0.85, 0, 0.07, 1, 0.6, 0.1, 0, 0.05], TASKEMER: [0.95, 1.8, 0.85, 1, 0.14, 2, 0.6, 0.34, 0, 0.06],
  // zemin kat (4 m): ölçüler 1,25'e bölünmüş
  VITRIN: [-0.5, 2.24, 0.24, 0, 0, 3, 0.82, 0.24, 2, 0.055], ACIK: [-0.42, 2.42, 0.02, 0, 0, 1, 0, 0.2, 3, 0], KEPENK: [-0.42, 2.44, 0.02, 0, 0, 1, 0, 0.13, 1, 0], KEMERV: [-0.8, 2.72, 0.1, 0.9, 0.16, 2, 0.62, 0.32, 2, 0.07],
  KAPI: [1.45, 2.25, 0.05, 0, 0.16, 1, 0, 0.32, 1, 0], KAPIKEMER: [1.6, 2.6, 0.05, 1, 0.2, 1, 0, 0.42, 1, 0], ZEMPEN: [1.12, 1.55, 0.85, 0, 0.13, 2, 0.7, 0.2, 0, 0.06], AHSAPV: [-0.44, 2.1, 0.42, 0, 0, 4, 0.74, 0.18, 2, 0.06], FERAH: [-0.36, 2.44, 0.04, 0, 0, 2, 0, 0.3, 2, 0.045],
};
export const TA = Object.keys(TIP), TN = Object.fromEntries(TA.map((a, i) => [a, i])), TS = TA.map(a => TIP[a]);
export const TABAN = 24, FL = { SOL: 64, SAG: 128, BANT: 256 };
// Duvar yüzeyi = fotoğraf katı + 8 x örgü
export const F = { SIVA: 0, TUGLA: 1, TAS: 2, KESME: 3, KIREMIT: 4, BETON: 5 }, ORGU = { YOK: 0, KESME: 1, RUSTIK: 2, TAHTA: 3, MOZAIK: 4, PANEL: 5, YIV: 6 };
const ORG = [[100, 100, 0, 0], [0.38, 0.95, 0.012, 0.45], [0.5, 1.3, 0.04, 1], [0.17, 100, 0.014, 0.75], [0.1, 0.2, 0.006, 0.18], [1.6, 1.2, 0.014, 0.3], [0.42, 100, 0.026, 0.8]];
// İç dokular: 40 karo, dörder dörder katmanlarda (dokular.js çizer)
export const ICKAT = [K.SIVA, K.TAS, K.TUGLA, K.AHSAP, K.CAM, K.BETON, K.DUKKAN1, K.DUKKAN2, K.KAPI, K.VITRIN], IC = { KAPI: 20, KEPENK: 24, ODA: 28 };

// Duvarla üstündeki parçalar aynı kiri taşır
export const kir = dk => { const Q = positionWorld, a = texture(dk.leke, vec2(Q.x.add(Q.z).div(9), Q.y.div(26))).b, b = texture(dk.leke, vec2(Q.x.sub(Q.z).div(31), Q.y.div(19))).b; return a.mul(0.6).add(b.mul(0.5)); };

export function cepheMalzemesi(dk) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), V4 = l => uniformArray(l.map(v => new THREE.Vector4(...v)));
  const b = attribute('bilgi', 'vec4'), o = attribute('olcu', 'vec4').mul(65535).add(0.5).floor(), boya = attribute('renk', 'vec4');
  const gw = o.x.div(1000), kY = o.y.div(1000), kat = mod(o.z, 64), aks = floor(o.z.div(64)), ws = o.w.div(10000), ky = kY.div(3.2);
  const col = floor(uv().x), row = floor(uv().y).min(kat.sub(1)), seed = floor(b.y.add(0.5)), bina = mod(seed, 1000), id = col.add(row.mul(37)).add(seed.mul(613)).add(5), H = k => hash(id.add(k * 977)), HB = k => hash(bina.add(k * 1013));
  // boşluğun türü: ilk kat, ara katlar, son kat, tek akslar
  const pk = floor(b.x.add(0.5)), hane = i => mod(floor(pk.div(TABAN ** i)), TABAN), tD = hane(3), tek = mod(col, 2).mul(step(0.5, tD));
  const tip = mix(select(row.lessThan(0.5), hane(0), select(row.greaterThan(kat.sub(1.5)), hane(2), hane(1))), tD, tek).add(0.5).floor().toInt(), S1 = V4(TS.map(t => t.slice(0, 4))).element(tip), S2 = V4(TS.map(t => t.slice(4, 8))).element(tip), S3 = V4(TS.map(t => [t[8], t[9], 0, 0])).element(tip);
  const x = fract(uv().x).sub(0.5).mul(gw), y = uv().y.sub(row).mul(kY), ax = fwidth(uv().x).mul(gw).clamp(0.0015, 1.2), ay = fwidth(uv().y).mul(kY).clamp(0.0015, 1.2);
  const W = select(S1.x.lessThan(0), gw.add(S1.x), S1.x.mul(ws)), hw = W.mul(0.5), y0 = S1.z.mul(ky), y1 = S1.z.add(S1.y).mul(ky), dolu = step(0.01, W), derin = S2.w;
  const kap = (v, a, c, w) => min(v.add(w.mul(0.5)), c).sub(max(v.sub(w.mul(0.5)), a)).max(0).div(w); // [a,c] aralığının pikseldeki payı
  const tepe = (px, g) => { const q = px.div(hw.add(g).max(0.01)).clamp(-1, 1); return y1.add(g).sub(S1.w.mul(hw.add(g)).mul(float(1).sub(sqrt(q.mul(q).oneMinus().max(0))))); };
  const ici = (px, py, g, alt = 0) => kap(px, hw.add(g).negate(), hw.add(g), ax).mul(tepe(px, g).sub(py).div(ay).add(0.5).clamp(0, 1)).mul(py.sub(y0.sub(alt)).div(ay).add(0.5).clamp(0, 1)).mul(dolu);
  // bakış ışını duvarın kendi ekseninde
  const N = normalWorldGeometry, T = normalize(cross(vec3(0, 1, 0), N).add(vec3(1e-5, 0, 0))), dir = normalize(positionWorld.sub(cameraPosition)), dx = dot(dir, T), dy = dir.y, dz = dot(dir, N).negate().max(0.04);
  const boy = derin.div(dz), gx = x.add(dx.mul(boy)), gy = y.add(dy.mul(boy)), aciklik = ici(x, y, float(0)), camda = ici(gx, gy, float(0)), yan = aciklik.mul(camda.oneMinus());
  const icX = hw.sub(sign(dx).mul(x)).div(abs(dx).max(1e-4)), icY = select(dy.greaterThan(0), tepe(x, float(0)).sub(y), y.sub(y0)).div(abs(dy).max(1e-4)), yatik = step(icX, icY); // hangi yüze çarptı
  // çerçeve
  const cf = S3.y, en = y1.sub(y0).max(0.01), u1 = gx.div(W.max(0.01)).add(0.5), v1 = gy.sub(y0).div(en), bol = u1.mul(S2.y), kayit = kap(abs(bol.sub(floor(bol.add(0.5)))).mul(W).div(S2.y), float(-1), cf.mul(0.42), ax), yk = kap(gy, y0.add(en.mul(S2.z)).sub(cf.mul(0.4)), y0.add(en.mul(S2.z)).add(cf.mul(0.4)), ay).mul(step(0.01, S2.z));
  const cerceve = max(max(kayit, yk), float(1).sub(ici(gx, gy, cf.negate(), cf.negate()))).mul(step(0.001, cf));
  const vitrin = step(1.5, S3.x), kapali = step(0.5, S3.x).mul(vitrin.oneMinus()), camsiz = step(2.5, S3.x), oda = step(S3.x, 0.5);
  const hc = HB(3), hv = H(9), cerR = mix(select(hc.lessThan(0.42), vec3(0.74, 0.73, 0.7), select(hc.lessThan(0.66), vec3(0.075, 0.042, 0.026), select(hc.lessThan(0.8), vec3(0.2, 0.19, 0.17), select(hc.lessThan(0.9), vec3(0.03, 0.07, 0.055), vec3(0.32, 0.2, 0.11))))), vec3(0.76, 0.76, 0.75), step(0.86, H(4)).mul(oda));
  const vitR = select(hv.lessThan(0.34), vec3(0.02, 0.021, 0.023), select(hv.lessThan(0.5), vec3(0.42, 0.43, 0.44), select(hv.lessThan(0.66), vec3(0.09, 0.045, 0.024), select(hv.lessThan(0.76), vec3(0.02, 0.06, 0.045), select(hv.lessThan(0.86), vec3(0.035, 0.05, 0.1), vec3(0.62, 0.6, 0.55))))));
  // arkadaki oda: ışın yan duvara, tavana, yere ya da arka duvara çarpar
  const DR = mix(float(3.2), float(4.6), vitrin), gx2 = gw.mul(0.5), tav = kY.mul(mix(float(0.99), float(0.86), vitrin)), rx = gx2.sub(sign(dx).mul(gx)).max(0).div(abs(dx).max(1e-4)), ry = select(dy.greaterThan(0), tav.sub(gy), gy).max(0).div(abs(dy).max(1e-4)), rz = DR.div(dz), rt = min(rx, min(ry, rz));
  const ox = gx.add(dx.mul(rt)), oy = gy.add(dy.mul(rt)), oz = dz.mul(rt).div(DR), arka = step(rz, min(rx, ry)), yanD = step(rx, min(ry, rz)).mul(arka.oneMinus());
  const uvR = mix(mix(vec2(ox.div(gw).add(0.5), mix(float(0.02), float(0.985), step(0, dy))), vec2(oz.mul(0.98), oy.div(tav)), yanD), vec2(ox.div(gw).add(0.5), oy.div(tav)), arka), uvK = mix(uvR, vec2(u1, v1), kapali).clamp(0.006, 0.994);
  const karo = select(S3.x.greaterThan(0.5), aks, floor(H(6).mul(8)).add(IC.ODA)), kk = mod(karo, 4), kl = uniformArray(ICKAT).element(floor(karo.div(4)).toInt()), pay = max(ax, ay).mul(512 / 3).max(0.5);
  const icD = texture(dk.renk, vec2(mod(kk, 2), floor(kk.div(2))).add(uvK).mul(0.5)).depth(kl.toInt()).level(pay.log2().max(0)).rgb;
  // perde: tül, yanlara toplanmış kalın perde, yarı inik stor
  const p1 = H(1), p2 = H(2), yer = abs(u1.sub(0.5)).mul(2), kiv = sin(gx.mul(p2.mul(26).add(30)).add(p1.mul(40))).mul(0.5).add(0.5).mul(smoothstep(0.05, 0.02, ax)).add(smoothstep(0.02, 0.05, ax).mul(0.5));
  const tul = step(p1, 0.52).mul(step(p2.mul(0.35).sub(0.12), yer)).mul(0.86), kalin = step(0.45, p1).mul(step(p1, 0.72)).mul(step(p2.mul(0.35).add(0.5), yer)), stor = step(0.7, p1).mul(step(p1, 0.88)).mul(step(p2.mul(0.7).add(0.15), v1)), ort = max(tul, max(kalin, stor)).mul(oda);
  const pr = H(5), perR = mix(vec3(0.62, 0.6, 0.55), select(pr.lessThan(0.4), vec3(0.45, 0.38, 0.28), select(pr.lessThan(0.6), vec3(0.24, 0.09, 0.07), select(pr.lessThan(0.75), vec3(0.16, 0.2, 0.22), vec3(0.5, 0.48, 0.43)))), max(kalin, stor)).mul(kiv.mul(0.45).add(0.6));
  const icR = icD.mul(mix(float(0.5), float(0.85), vitrin)).mul(oz.mul(-0.55).add(1)), gor = mix(icR, perR.mul(0.62), ort);
  // ---- duvar ----
  const mz = floor(b.w.add(0.5)), ft = mod(mz, 8), og = mod(floor(mz.div(8)), 8), fl = floor(mz.div(64)), bit = i => mod(floor(fl.div(i)), 2), boyu = uv().x.mul(gw), yy = positionWorld.y, G = V4(ORG).element(og.toInt());
  const Q = positionWorld, l2 = texture(dk.leke, vec2(boyu.add(bina.mul(3.7)).div(13), yy.div(11))).b, l3 = texture(dk.leke, vec2(boyu.sub(bina).div(2.3), yy.div(21))).b;
  const eskilik = HB(7), sivaMi = step(ft, 0.5).add(step(4.5, ft)).min(1).mul(step(og, 0.5)).mul(step(kat, 62.5)), dok = smoothstep(0.0, 0.035, mx_noise_float(vec3(boyu.mul(0.55).add(bina), yy.mul(0.7), bina)).add(mx_noise_float(vec3(boyu.mul(2.7), yy.mul(3.1), bina)).mul(0.3)).sub(mix(float(1.4), float(0.34), smoothstep(0.66, 1, eskilik)).add(smoothstep(1, 12, b.z).mul(0.12)))).mul(sivaMi); // dökülen sıva altından tuğla
  const fk = mix(ft, float(F.TUGLA), step(0.5, dok)).add(0.5).floor().toInt(), olc = uniformArray([3.2, 1.9, 2.8, 2.6, 2.5, 3.6]).element(fk), fu = select(abs(N.y).greaterThan(0.6), positionWorld.xz, vec2(boyu.add(bina.mul(1.37)), yy)).div(olc), fh = texture(dk.foto.renk, fu).depth(fk).rgb, fy = texture(dk.foto.yuzey, fu).depth(fk);
  const fr = mix(vec3(dot(fh, vec3(0.2126, 0.7152, 0.0722)).div(uniformArray(DUVAR_ORT.map(c => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722)).element(fk))), fh.div(uniformArray(DUVAR_ORT.map(c => new THREE.Vector3(...c))).element(fk)), 0.25).min(vec3(1.8));
  // örgü: derz çizgileri ve pahları
  const ss = floor(yy.div(G.x)), fy1 = fract(yy.div(G.x)).mul(G.x), fx1 = fract(boyu.div(G.y).add(mod(ss, 2).mul(0.5))).mul(G.y), sol = smoothstep(0.3, 0.7, ay.div(G.x)).oneMinus().mul(G.w), d = G.z, pah = d.mul(1.6);
  const derz = max(kap(fy1, float(0), d, ay), kap(fx1, float(0), d, ax)).mul(sol), ornY = kap(fy1, G.x.sub(pah), G.x, ay).sub(kap(fy1, d, d.add(pah), ay)).mul(sol), ornX = kap(fx1, G.y.sub(pah), G.y, ax).sub(kap(fx1, d, d.add(pah), ax)).mul(sol), tasTon = hash(ss.add(400).mul(71).add(floor(boyu.div(G.y).add(mod(ss, 2).mul(0.5))).add(50))).sub(0.5).mul(0.22).mul(step(0.5, og)).mul(step(og, 2.5));
  // köşe taşları ve kat silmesi
  const ks = floor(yy.div(0.42)), kg = mod(ks, 2).mul(0.2).add(0.34), kf = fract(yy.div(0.42)).mul(0.42), L = select(tip.greaterThan(14), float(1), aks).mul(gw), kose = max(kap(boyu, float(0), kg, ax).mul(bit(1)), kap(L.sub(boyu), float(0), kg, ax).mul(bit(2))), kd = kose.mul(max(kap(kf, float(0), float(0.018), ay), kap(abs(min(boyu, L.sub(boyu)).sub(kg)), float(-1), float(0.012), ax)));
  const bant = max(kap(y, kY.sub(0.17), kY.sub(0.02), ay), kap(y, float(0), float(0.05), ay)).mul(bit(4)), bantN = kap(y, kY.sub(0.06), kY.sub(0.02), ay).sub(kap(y, kY.sub(0.17), kY.sub(0.12), ay)).mul(bit(4));
  // söve ve denizlik
  const sg = S2.x.mul(ws), sove = ici(x, y, sg).mul(aciklik.oneMinus()).mul(step(0.01, S2.x)), dw = hw.add(sg).add(0.06), pencereMi = step(0.3, S1.z).mul(oda), denizlik = kap(x, dw.negate(), dw, ax).mul(kap(y, y0.sub(0.09), y0, ay)).mul(pencereMi), altG = kap(x, dw.negate(), dw, ax).mul(kap(y, y0.sub(0.19), y0.sub(0.09), ay)).mul(pencereMi), sovD = kap(abs(x).sub(hw).sub(sg).abs(), float(-1), float(0.018), ax).mul(ici(x, y, sg.add(0.03))).mul(step(0.01, S2.x));
  const akinti = kap(x, dw.negate(), dw, ax).mul(smoothstep(1.1, 0, y0.sub(y))).mul(step(y, y0)).mul(smoothstep(0.35, 0.85, l3)).mul(pencereMi);
  const sus = max(max(sove, denizlik), max(kose, bant)), susR = mix(boya.rgb, vec3(0.72, 0.68, 0.6), boya.w), kirK = kir(dk), kirG = kirK.mul(1.1).add(0.24).clamp(0.6, 1.1);
  const govde = mix(boya.rgb, vec3(0.27, 0.125, 0.08), dok).mul(fr).mul(tasTon.add(1)), duvR = mix(govde, susR.mul(fr.mul(0.4).add(0.6)), sus).mul(kirG).mul(mix(float(0.6), float(1), smoothstep(0, 1.8, b.z))).mul(float(1).sub(akinti.mul(0.42))).mul(float(1).sub(derz.mul(0.55))).mul(float(1).sub(max(kd, max(altG.mul(0.55), sovD)).mul(0.45)));
  // ---- birleşim ----
  const ust = smoothstep(0.02, 0.4, tepe(gx, float(0)).sub(gy)).mul(0.5).add(0.5), terR = mix(boya.rgb, susR, 0.6).mul(kirG).mul(select(yatik.greaterThan(0.5), float(0.72), select(dy.greaterThan(0), float(0.42), float(0.9))));
  const kpR = icD.mul(H(8).mul(0.35).add(0.72)), camM = camda.mul(kapali.oneMinus()).mul(cerceve.oneMinus()).mul(camsiz.oneMinus()), cR = mix(cerR, vitR, vitrin).mul(ust), yans = mix(float(0.3), float(0.14), vitrin).mul(smoothstep(0, 14, b.z).mul(0.6).add(0.4)).mul(camM);
  const icerde = mix(mix(gor.mul(ust), cR, cerceve), kpR.mul(ust), kapali), bos = mix(terR, mix(icerde, vec3(0.7, 0.76, 0.82), yans), camda);
  const uz = smoothstep(0.45, 0.95, max(ax.div(gw), ay.div(kY))), yakinR = mix(duvR, bos, aciklik), oran = W.mul(en).div(gw.mul(kY)).clamp(0, 0.9);
  const taban = mix(yakinR, mix(duvR, vec3(0.1, 0.11, 0.12), oran), uz); m.colorNode = taban;
  const duvarda = aciklik.oneMinus(), egX = H(11).sub(0.5).mul(0.035), egY = H(12).sub(0.5).mul(0.035), fn = fy.xy.mul(2).sub(1).mul(mix(float(0.9), float(0.45), sus));
  const nx = fn.x.add(ornX.mul(0.9).mul(sus.oneMinus())).mul(duvarda).add(egX.mul(camM)).add(yan.mul(yatik).mul(sign(dx)).mul(-1.6)), ny = fn.y.add(ornY.mul(0.9).mul(sus.oneMinus())).add(bantN.mul(0.8)).mul(duvarda).add(egY.mul(camM)).add(yan.mul(yatik.oneMinus()).mul(sign(dy)).mul(-1.6));
  m.normalNode = transformNormalToView(normalize(N.add(T.mul(nx)).add(vec3(0, 1, 0).mul(ny))));
  m.roughnessNode = mix(mix(fy.b.mul(0.45).add(0.5), float(0.6), aciklik), float(0.05), camM.mul(uz.oneMinus())); m.metalnessNode = yans.mul(uz.oneMinus());
  // gece: her oda kendi kararını verir; dükkânların çoğu açık
  const ton = H(14), acikD = step(0.24, H(13)), yanik = mix(step(0.64, H(13)), acikD, vitrin), isik = mix(vec3(1, 0.55, 0.24), vec3(1, 0.8, 0.56), ton).mul(ton.mul(0.7).add(0.5)), parla = mix(icD.mul(oz.mul(-0.4).add(1)).mul(1.25).add(0.03), perR.mul(kiv.mul(0.3).add(0.75)).mul(1.1), ort).mul(isik);
  const camGor = camda.mul(cerceve.oneMinus()).mul(kapali.oneMinus()).mul(aciklik), sokak = lamba.mul(exp(b.z.negate().div(4.2))).mul(0.3);
  m.emissiveNode = parla.mul(yanik).mul(mix(camGor, oran.mul(0.7), uz)).mul(gece).mul(mix(float(1.4), float(1.05), vitrin)).add(icD.mul(camGor).mul(vitrin).mul(0.16).mul(gece.oneMinus())).add(taban.mul(sokak).mul(gece));
  return m;
}

// Söve, balkon, demir ve çatı eşyası. tur: 0 örnek renginde, 1 kendi rengi, 2 cam, 3 metal, 4 çiçek (örneğe göre renk değişir)
export function esyaMalzemesi(dk) {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), r = attribute('renk', 'vec4'), e = attribute('ek', 'vec4'), t = r.w, boya = step(t, 0.5), cam = step(1.5, t).mul(step(t, 2.5)), metal = step(2.5, t).mul(step(t, 3.5)), cic = step(3.5, t);
  const s = hash(e.w.mul(37).add(3)), cr = select(s.lessThan(0.4), vec3(0.62, 0.05, 0.05), select(s.lessThan(0.65), vec3(0.75, 0.22, 0.34), select(s.lessThan(0.85), vec3(0.8, 0.72, 0.6), vec3(0.75, 0.4, 0.05))));
  const kr = kir(dk).mul(1.1).add(0.24).clamp(0.6, 1.1), taban = mix(mix(r.rgb.mul(mix(vec3(1), e.rgb, boya)).mul(mix(kr, float(1), cam)), vec3(0.03, 0.036, 0.042), cam), cr.mul(r.rgb.add(0.35)), cic);
  m.colorNode = taban; m.roughnessNode = mix(mix(float(0.84), float(0.45), metal), float(0.07), cam); m.metalnessNode = metal.mul(0.45).add(cam.mul(0.25)); m.emissiveNode = sokakIsigi(taban).mul(0.45); return m;
}
