// Esc menüsü ve ayarlar. Seçimler tarayıcıda saklanır.
const $ = i => document.getElementById(i), YER = 'istanbul3d-ayar';
export const KALITE = { dusuk: { ad: 'Düşük', oran: 0.75, uzak: 120, golge: 1024 }, orta: { ad: 'Orta', oran: 1, uzak: 180, golge: 2048 }, yuksek: { ad: 'Yüksek', oran: 1.5, uzak: 230, golge: 2048 } };
export const YOGUN = { bos: ['Boş', 0], sakin: ['Sakin', 0.5], normal: ['Normal', 1], yogun: ['Yoğun', 1.6] };
export class Menu {
  constructor(saatler, uygula, is) { // uygula(ayar, hangisi), is: {devam, yol, bas, cik}
    let k = {}; try { k = JSON.parse(localStorage.getItem(YER) || '{}'); } catch { /* bozuk kayıt: varsayılanlar */ }
    this.a = { kalite: 'yuksek', trafik: 'normal', saat: 'aksam', ses: 70, fare: 100, fps: false, ...k }; if (!KALITE[this.a.kalite]) this.a.kalite = 'yuksek'; if (!YOGUN[this.a.trafik]) this.a.trafik = 'normal'; if (!saatler[this.a.saat]) this.a.saat = 'aksam';
    this.uygula = uygula; this.dug = {};
    const sec = (ad, l) => { this.dug[ad] = l.map(([d, y]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = y; b.onclick = () => this.ayarla(ad, d); $('a-' + ad).append(b); return [d, b]; }); };
    sec('saat', Object.entries(saatler).map(([d, s]) => [d, s.ad])); sec('kalite', Object.entries(KALITE).map(([d, s]) => [d, s.ad])); sec('trafik', Object.entries(YOGUN).map(([d, s]) => [d, s[0]]));
    for (const ad of ['ses', 'fare']) $('a-' + ad).oninput = e => this.ayarla(ad, +e.target.value); $('a-fps').onchange = e => this.ayarla('fps', e.target.checked);
    for (const ad in is) $('m-' + ad).onclick = is[ad]; this.goster();
  }
  goster() { for (const ad in this.dug) for (const [d, b] of this.dug[ad]) b.setAttribute('aria-pressed', d === this.a[ad]); for (const ad of ['ses', 'fare']) { $('a-' + ad).value = this.a[ad]; $('a-' + ad).nextElementSibling.textContent = '%' + this.a[ad]; } $('a-fps').checked = this.a.fps; }
  ayarla(ad, d) { this.a[ad] = d; try { localStorage.setItem(YER, JSON.stringify(this.a)); } catch { /* saklanamıyorsa bu oturumda geçerli */ } this.goster(); this.uygula(ad, d); }
  get acik() { return !$('menu').hidden; }
  ac() { $('menu').hidden = false; $('m-devam').focus(); }
  kapat() { $('menu').hidden = true; document.activeElement?.blur?.(); }
}
