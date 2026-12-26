// İstanbul 3D: her şeyin birleştiği yer.
import '@fontsource-variable/archivo/wdth.css';
import * as THREE from 'three/webgpu';
import { pass, rtt, vec2, screenSize, uniform, vec3, float, mix, screenUV, smoothstep, renderOutput, saturation, luminance } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { haritaYukle, metre } from './harita.js';
import { Carpisma } from './carpisma.js';
import { simgeTemizle } from './dunya/simge.js';
import { zeminDokulari, cepheDokulari, dalgaDokusu } from './dunya/dokular.js';
import { kiyiHaritasi, gece } from './dunya/ortak.js';
import { araziKur, agaclariKur } from './dunya/arazi.js';
import { binalariKur } from './dunya/binalar.js';
import { carsiKur } from './dunya/carsi.js';
import { yollariKur } from './dunya/yollar.js';
import { suKur } from './dunya/su.js';
import { Gokyuzu, SAATLER } from './dunya/gokyuzu.js';
import { Isaretler } from './dunya/isaretler.js';
import { fotoYukle } from './dunya/foto.js';
import { Trafik } from './trafik/trafik.js';
import { paketYukle } from './trafik/arac-paketi.js';
import { Tramvay } from './trafik/tramvay.js';
import { Insanlar, insanYukle } from './insan/insanlar.js';
import { Sahil } from './dunya/sahil.js';
import { Menu, KALITE, YOGUN } from './arayuz/menu.js';
import { Araba } from './oyuncu/araba.js';
import { Yaya, yayaYukle } from './oyuncu/yaya.js';
import { Kamera } from './oyuncu/kamera.js';
import { MotorSesi } from './oyuncu/motor-sesi.js';
import { oku, basildi, fareKur, fare } from './oyuncu/girdi.js';
import { Arayuz } from './arayuz/arayuz.js';

const $ = i => document.getElementById(i), tuval = $('sahne'), PAR = new URLSearchParams(location.search);
const nefes = () => new Promise(r => setTimeout(r)); // tarayıcıya çizme fırsatı ver
let yuzde = 0; const ilerle = v => { yuzde = Math.max(yuzde, v); $('dolu').style.width = yuzde * 100 + '%'; };

async function kur() {
  const render = new THREE.WebGPURenderer({ canvas: tuval, antialias: false, powerPreference: 'high-performance', forceWebGL: PAR.has('webgl') });
  render.toneMapping = THREE.AgXToneMapping; render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap;
  render.setPixelRatio(Math.min(devicePixelRatio, +(PAR.get('oran') || 1.5))); render.setSize(innerWidth, innerHeight); await render.init();
  const sahne = new THREE.Scene(), kam = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.25, 12000);
  const paketSoz = paketYukle(), fotoSoz = fotoYukle(); const [h, yy, iv] = await Promise.all([haritaYukle(() => ilerle(0.12)), yayaYukle(), insanYukle(), document.fonts.load('600 74px "Archivo Variable"', 'İŞĞ')]);
  ilerle(0.25); await nefes();
  kiyiHaritasi(h); simgeTemizle(h); const carp = new Carpisma(h); ilerle(0.32); await nefes();
  const zd = h.zd = zeminDokulari(); zd.foto = await fotoSoz; ilerle(0.42); await nefes();
  const cd = cepheDokulari(v => ilerle(0.42 + v * 0.25)); await nefes();
  const dalga = dalgaDokusu(); ilerle(0.72); await nefes();
  const dunya = new THREE.Group(); sahne.add(dunya);
  dunya.add(araziKur(h, zd)); ilerle(0.77); await nefes();
  dunya.add(yollariKur(h, zd)); for (const c of h.galata?.cit || []) carp.ekle(...c); ilerle(0.84); await nefes();
  cd.leke = zd.asfalt.normal; cd.foto = zd.foto.duvar; const binalar = binalariKur(h, cd), cephe = binalar.userData.cephe; dunya.add(binalar); await nefes(); const carsi = carsiKur(h, zd, binalar.userData, binalar.userData.carsiAd, carp); binalar.userData.bitir(); dunya.add(carsi); if (carsi.userData.ek) sahne.add(carsi.userData.ek); kam.layers.enable(1); ilerle(0.9); await nefes();
  dunya.add(agaclariKur(h, carp)); ilerle(0.94); await nefes();
  const isaret = new Isaretler(h); dunya.add(isaret.grup); await nefes(); const trafik = new Trafik(h, carp, isaret, await paketSoz); sahne.add(trafik.grup); await nefes(); const tram = new Tramvay(h, carp, trafik); sahne.add(tram.grup); await nefes(); const insan = new Insanlar(iv, h, carp); insan.isaret = isaret; sahne.add(insan.grup); const sahil = new Sahil(h, carp, insan); sahne.add(sahil.grup); await nefes();
  // Uzaktaki küçük eşya çizilmez, uzak kümeler gölge düşürmez
  const kume = []; dunya.traverse(m => { if (!m.isMesh) return; const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const b = m.isInstancedMesh ? m.boundingSphere : g.boundingSphere; if (!b || m.parent === cephe.grup || b.radius > 700) return; const r = g.boundingSphere.radius; kume.push([m, b, m.isInstancedMesh ? (r < 0.9 ? 110 : r < 3 ? 220 : 800) : m.userData.uzak || 1e9, m.castShadow]); if (m.userData.uzak || m.isInstancedMesh && r < 3) m.layers.set(1); });
  let kumeSon = null; const kumeAyar = p => { if (kumeSon && kumeSon.distanceTo(p) < 15) return; kumeSon = p.clone(); for (const [m, b, uz, golge] of kume) { const d = b.center.distanceTo(p) - b.radius; m.visible = d < uz; m.castShadow = golge && d < 300; } };
  const su = suKur(dalga, +(PAR.get('ayna') || 0.5)); sahne.add(su);
  const gok = new Gokyuzu(sahne, render, kam, su);

  const araba = new Araba(await paketSoz, h, carp); sahne.add(araba.kok); araba.isikEkle();
  const yaya = new Yaya(yy, h, carp); sahne.add(yaya.kok); yaya.kok.visible = true;
  araba.trafik = yaya.trafik = trafik;
  const kamera = new Kamera(kam, h, carp), ui = new Arayuz(h); ui.iskele = sahil.isk; fareKur(tuval);

  // Başlangıç: Eminönü, Galata Köprüsü'nün ayağı
  const [bx, bz] = metre(h.geo, 41.01815, 28.97196), [hx, hz] = metre(h.geo, 41.0205, 28.97365);
  const basaKoy = () => { araba.koy(bx, bz, Math.atan2(hx - bx, hz - bz)); kamera.yon = araba.yon; }; basaKoy();

  // Son görüntü: ışık tasmaması, hafif renk ayarı, köşe karartma
  const gecis = pass(sahne, kam, { samples: 4 }), renk = gecis.getTextureNode(), tasma = bloom(renk, 0.2, 0.55, 1.0);
  const post = new THREE.RenderPipeline(render); post.outputColorTransform = false;
  // Temas gölgesi: köşelerde, araç altlarında ışığın azalması. Derinlik önce tek örnekli bir dokuya alınır.
  const derinTex = gecis.getTextureNode('depth'), derin = rtt(derinTex.r, null, null, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const kose3 = ao(derin, null, kam); kose3.resolutionScale = 0.5; kose3.radius.value = 1.4; kose3.thickness.value = 1; kose3.distanceExponent.value = 1.2; kose3.scale.value = 1.1; kose3.samples.value = 12;
  // Yarım çözünürlüklü gölgenin benek ve noktaları komşu örneklerle yumuşatılır
  const kd = kose3.getTextureNode(), adim = vec2(1).div(screenSize).mul(2.2), yumusak = [[0, 0], [1, 0.4], [-0.4, 1], [-1, -0.4], [0.4, -1], [1.7, -1.5], [-1.7, 1.5], [1.5, 1.7], [-1.5, -1.7]].map(([x, y]) => kd.sample(screenUV.add(adim.mul(vec2(x, y)))).r.max(0.25)).reduce((t, v) => t.add(v)).div(9);
  const aoGuc = uniform(PAR.has('aosuz') ? 0 : 1), isikli = smoothstep(0.5, 3, renk.r.max(renk.g)), golge = mix(float(1), yumusak, aoGuc.mul(float(1).sub(isikli.mul(0.6))));
  const cikti = renderOutput(renk.mul(golge).add(tasma)), kose = smoothstep(1.05, 0.35, screenUV.sub(0.5).length());
  // Renk ayarı saate göre: karşıtlık, doygunluk, ışıkta sıcak gölgede serin ton
  const ton = { kontrast: uniform(0.55), doygun: uniform(1.12), isik: uniform(new THREE.Vector3(1, 1, 1)), golge: uniform(new THREE.Vector3(1, 1, 1)) };
  const kon = cikti.rgb.clamp(0, 1), egri = kon.mul(kon).mul(float(3).sub(kon.mul(2))), boyali = saturation(mix(kon, egri, ton.kontrast), ton.doygun); post.outputNode = boyali.mul(mix(ton.golge, ton.isik, smoothstep(0.1, 0.65, luminance(kon)))).mul(mix(float(0.84), float(1), kose));

  const saatler = Object.keys(SAATLER); let si = Math.max(0, saatler.indexOf(PAR.get('saat') || JSON.parse(localStorage.getItem('istanbul3d-ayar') || '{}').saat || 'aksam'));
  const saatAyarla = async i => { si = i; await gok.ayarla(saatler[i]); { const s = SAATLER[saatler[i]]; ton.kontrast.value = s.kontrast; ton.doygun.value = s.doygun; ton.isik.value.set(...s.isikT); ton.golge.value.set(...s.golgeT); } tasma.strength.value = saatler[i] === 'gece' ? 0.42 : 0.12; tasma.threshold.value = { gece: 1, aksam: 5 }[saatler[i]] ?? 12; $('saat').textContent = SAATLER[saatler[i]].ad; };
  await saatAyarla(si); ilerle(0.97); await nefes();

  let arac = true, oyun = false, ses = null, sonra = 0, birik = 0, on = performance.now(), fpsT = 0, fpsN = 0, girisT = 0, kurtar = false;
  const oturt = () => { yaya.gemi = null; yaya.suruyor = true; yaya.kok.visible = false; };
  oturt();
  const bin = () => { arac = true; oturt(); kamera.ilk = false; };
  const in_ = () => {
    if (Math.abs(araba.hiz) > 4) return; const S = Math.sin(araba.yon), C = Math.cos(araba.yon);
    for (const [y, f] of [[1.75, 0], [-1.75, 0], [0, -3.2], [0, 3.2]]) { const x = araba.x + C * y + S * f, z = araba.z - S * y + C * f; if (carp.daire(x, z, 0.4) || h.yuzey(x, z) < 0) continue; arac = false; yaya.kok.visible = true; yaya.suruyor = false; yaya.koy(x, z, araba.yon); return; }
  };
  // Vapur: iskelede bin, denizde güvertede gez, karşıda in. Beklemek ya da yolu izlemek istemeyen zamanı sarar.
  const dk = s => s < 90 ? `${Math.max(5, Math.round(s / 5) * 5)} sn` : `${Math.round(s / 60)} dk`;
  const vapurE = () => {
    const G = yaya.gemi; if (G) { const { v } = G; if (v.bek > 0) isinla(() => { const i = v.isk[sahil.durak(v)]; yaya.gemi = null; yaya.koy(...i.kara, Math.atan2(i.nx, i.nz)); kamera.yon = yaya.yon; }); else isinla(() => { sahil.sar(() => v.bek > 0, kam.position); v.bek = Math.max(v.bek, 30); }); return; }
    const i = sahil.yakinIskele(yaya.x, yaya.z); if (!i) return; const v = sahil.bagli(i); if (v) v.bek = Math.max(v.bek, 5); isinla(() => { const w = sahil.bagli(i); if (!w) { sahil.sar(() => sahil.bagli(i), kam.position); const n = sahil.bagli(i); if (n) n.bek = Math.max(n.bek, 25); return; } yaya.gemiyeBin(w, sahil.guv[w.s < 1 ? 1 : 0]); kamera.yon = w.a; w.bek = Math.min(w.bek, 5); });
  };
  const vapurIpucu = () => {
    if (yaya.gemi) { const { v } = yaya.gemi, s = sahil.sonraki(v); return v.bek > 0 ? `<b>E</b>Vapurdan in${v.isk.length > 1 ? ': ' + v.isk[sahil.durak(v)].ad : ''}` : `<b>E</b>Yolu atla, ${v.isk.length > 1 ? s.isk.ad : 'iskeleye'} ${dk(s.sn)}`; }
    const i = sahil.yakinIskele(yaya.x, yaya.z); if (!i) return ''; const v = sahil.bagli(i); if (!v) return '<b>E</b>Vapuru bekle'; const s = sahil.sonraki(v); return `<b>E</b>Vapura bin: ${v.isk.length > 1 ? s.isk.ad : i.ad}, ${dk(s.sn)}`;
  };
  const isinla = async f => { if (kurtar) return; kurtar = true; $('perde').classList.add('acik'); await new Promise(r => setTimeout(r, 380)); f(); kamera.ilk = true; $('perde').classList.remove('acik'); kurtar = false; };
  const yolaKoy = () => { const [x, z, y] = araba.guvenli; let en = null, ed = 1e9; for (const r of h.yollar) if (r.s <= 4) for (let i = 2; i < r.p.length; i += 2) { const mx = (r.p[i] + r.p[i - 2]) / 2, mz = (r.p[i + 1] + r.p[i - 1]) / 2, d = Math.hypot(mx - x, mz - z); if (d < ed && !carp.daire(mx, mz, 1.6) && h.yuzey(mx, mz) > 0) { ed = d; en = [mx, mz, Math.atan2(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1])]; } } if (ed < 3 || !en) araba.koy(x, z, y); else araba.koy(...en); };

  const H = 1 / 120;
  function kare(t) {
    if (basildi.has('Escape')) { basildi.clear(); if (menu.acik) devam(); else if (oyun) dur(); } if (navigator.getGamepads && !oyun && menu.acik) oku();
    const dt = menu.acik ? 0 : Math.max(0, Math.min(0.1, (t - on) / 1000)); on = t; if (menu.acik) fare.dx = fare.dy = fare.teker = 0; const g = oyun && !menu.acik ? oku() : { x: 0, y: 0, gaz: 0, fren: 0, el: 0, kos: 0 };
    if (oyun && !menu.acik) {
      if (basildi.has('KeyE')) { if (arac) in_(); else if (Math.hypot(yaya.x - araba.x, yaya.z - araba.z) < 3.6 && !yaya.gemi) bin(); else vapurE(); }
      if (basildi.has('KeyT')) menu.ayarla('saat', saatler[(si + 1) % saatler.length]);
      if (basildi.has('KeyH') && arac) ses?.korna(0);
      if (basildi.has('KeyR')) isinla(() => { if (!arac) bin(); yolaKoy(); });
      if (basildi.has('KeyF')) menu.ayarla('fps', !menu.a.fps);
    }
    birik += dt; let zip = basildi.has('Space'); basildi.clear();
    while (birik >= H) { birik -= H; araba.adim(H, arac ? g : { x: 0, gaz: 0, fren: 0, el: 1 }); if (!arac) { yaya.adim(H, g, kamera.yon, zip); zip = false; } }
    if (araba.suda > 1.1) isinla(() => araba.koy(...araba.guvenli)); if (!arac && yaya.y < -1.2) isinla(() => yaya.koy(araba.x + Math.cos(araba.yon) * 1.75, araba.z - Math.sin(araba.yon) * 1.75, araba.yon));
    if (araba.carpma > 0.99 && kamera.titre < 0.5) kamera.titre = 1;
    isaret.guncelle(dt); { const S = Math.sin(araba.yon), C = Math.cos(araba.yon), V = Math.abs(araba.hiz), od = oyun ? (arac ? araba : yaya) : kam.position, en = [1.2, -1.2].map(o => ({ x: araba.x + S * o, z: araba.z + C * o, y: araba.y, r: 1.1, dx: S, dz: C, v: V, oyuncu: arac })); if (!arac) en.push({ x: yaya.x, z: yaya.z, y: yaya.y, r: 0.6, dx: Math.sin(yaya.yon), dz: Math.cos(yaya.yon), v: yaya.v, oyuncu: 1 }); const eng = [...en]; if (dt) { insan.guncelle(Math.min(dt, 0.05), od, [{ x: araba.x, z: araba.z, a: araba.yon, v: V }, ...trafik.l]); eng.push(...insan.yolda); tram.guncelle(Math.min(dt, 0.05), od, en); for (const v of tram.l) for (const q of v.par) for (const s of [-2.1, 0, 2.1]) eng.push({ x: q.x + Math.sin(q.a) * s, z: q.z + Math.cos(q.a) * s, y: q.y, r: 1.4, dx: Math.sin(q.a), dz: Math.cos(q.a), v: q.v }); trafik.guncelle(Math.min(dt, 0.05), od, eng); } insan.bakis = oyun ? { kam: kam.position, bas: od } : null; sahil.guncelle(dt, kam.position); if (yaya.gemi) kamera.yon += yaya.gemiIzle(); insan.ciz(od); tram.ciz(kam.position); trafik.ciz(kam.position, dt); }
    araba.ciz(dt, arac && (g.fren > 0 && araba.hiz > 0.5 || g.el > 0), gece.value > 0.2); yaya.canlandir(dt);
    const p = arac ? araba : yaya;
    if (oyun) kamera.izle(dt, p, p.yon, arac ? araba.hiz : 0, arac);
    else if (!dondur) { girisT += dt; const a = girisT * 0.018 - 0.35; kam.position.set(-60 + Math.sin(a) * 60, 30, 95 + Math.cos(a) * 40); kam.lookAt(60, 34, -560); }
    su.userData.izle(kam.position); cephe.izle(kam.position); carsi.userData.izle?.(kam.position); kumeAyar(kam.position); gok.izle(oyun ? new THREE.Vector3(p.x, p.y, p.z) : kam.position);
    if (oyun) ui.guncelle(dt, p, arac ? araba.yon : kamera.yon, arac, araba, si);
    if (oyun) ui.ipucu(!arac && Math.hypot(yaya.x - araba.x, yaya.z - araba.z) < 3.6 && !yaya.gemi ? '<b>E</b>Arabaya bin' : arac ? '' : vapurIpucu());
    ses?.guncelle(arac && oyun && !menu.acik, araba, g.gaz); ses?.sehir(oyun && !menu.acik, sahil.enMarti, -Math.sin(sahil.martiYon - kamera.yon) * 0.8);
    const c0 = performance.now(); post.render(); const c1 = performance.now(); olcum.cpu = olcum.cpu * 0.95 + (c1 - c0) * 0.05; render.backend.device?.queue.onSubmittedWorkDone().then(() => { olcum.gpu = olcum.gpu * 0.95 + (performance.now() - c1) * 0.05; }); fpsN++; fpsT += dt; if (fpsT > 0.5) { olcum.fps = Math.round(fpsN / fpsT); if (!$('fps').hidden) $('fps').textContent = `${olcum.fps} kare/sn · ${(render.info.render.triangles / 1e6).toFixed(1)} M üçgen · ${render.info.render.drawCalls} çizim`; fpsT = fpsN = 0; }
  }
  const menu = new Menu(SAATLER, (ad, d) => {
    if (ad === 'saat') saatAyarla(saatler.indexOf(d)); if (ad === 'ses') ses?.duzey(d / 100); if (ad === 'fare') fare.hassas = d / 100; if (ad === 'fps') $('fps').hidden = !d;
    if (ad === 'trafik') trafik.carpan = insan.carpan = YOGUN[d][1]; if (ad === 'kalite') { const k = KALITE[d]; render.setPixelRatio(Math.min(devicePixelRatio, +(PAR.get('oran') || k.oran))); render.setSize(innerWidth, innerHeight); cephe.uzak = k.uzak; aoGuc.value = d === 'dusuk' || PAR.has('aosuz') ? 0 : 1; cephe.son = null; }
  }, { devam: () => devam(), yol: () => { devam(); isinla(() => { if (!arac) bin(); yolaKoy(); }); }, bas: () => { devam(); isinla(() => { if (!arac) bin(); basaKoy(); }); }, cik: () => { menu.kapat(); oyun = false; isinla(() => { if (!arac) bin(); basaKoy(); $('giris').classList.remove('git'); $('gosterge').hidden = true; $('basla').focus(); }); } });
  for (const ad of ['ses', 'fare', 'fps', 'trafik', 'kalite']) menu.uygula(ad, menu.a[ad]); menu.a.saat = saatler[si]; menu.goster();
  const dur = () => { menu.ac(); document.exitPointerLock?.(); }, devam = () => { menu.kapat(); on = performance.now(); tuval.requestPointerLock?.()?.catch?.(() => {}); };
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && oyun && !menu.acik) dur(); });
  let dondur = false; const olcum = { fps: 0, cpu: 0, gpu: 0 };
  on = performance.now(); kare(on + 16); await nefes(); ilerle(1);
  render.setAnimationLoop(kare);
  addEventListener('resize', () => { render.setSize(innerWidth, innerHeight); kam.aspect = innerWidth / innerHeight; kam.updateProjectionMatrix(); });
  const b = $('basla'); b.disabled = false; b.textContent = 'Sürmeye başla'; $('cubuk').style.opacity = 0;
  const basla = () => { if (oyun) return; oyun = true; $('giris').classList.add('git'); $('gosterge').hidden = false; b.blur(); basildi.clear(); try { ses ||= new MotorSesi(); ses.duzey(menu.a.ses / 100); trafik.kornaCal = (o, d) => ses.korna(d); tram.zil = d => ses.zil(d); sahil.duduk = d => { if (oyun && !menu.acik) ses.duduk(d); }; } catch { /* ses yoksa sessiz oyna */ } };
  b.onclick = basla; b.focus();
  // Geliştirme ve deneme için
  window.oyun = { kare, carsi, aoGuc, kose3, ton, SAATLER, post, menu, tram, insan, sahil, trafik, isaret, cephe, h, carp, araba, yaya, kam, kamera, gok, su, render, sahne, olcum, basla, bin, in_, saat: a => saatAyarla(saatler.indexOf(a)), bak: (x, y, z, X, Y, Z) => { dondur = true; oyun = false; kam.position.set(x, y, z); kam.lookAt(X, Y, Z); }, birak: () => { dondur = false; oyun = true; } };
}
kur().catch(e => { console.error(e); $('basla').textContent = 'Açılamadı'; $('giris').querySelector('p').textContent = 'Oyun açılamadı. Güncel Chrome, Edge ya da Safari ile dene. Hata: ' + e.message; });
