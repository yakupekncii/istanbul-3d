// Motor, rüzgâr ve lastik sesi: tarayıcıda üretilir.
export class MotorSesi {
  constructor() {
    const c = this.c = new AudioContext(), ana = this.ana = c.createGain(); ana.gain.value = 0; const u = this.usta = c.createGain(); u.gain.value = 0.7; u.connect(c.destination); ana.connect(u);
    const f = this.f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 0.8; const g = this.mg = c.createGain(); g.gain.value = 0.16; f.connect(g).connect(ana);
    const ws = c.createWaveShaper(); ws.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.4)); ws.connect(f);
    this.os = [[0.5, 'sawtooth', 0.5], [1, 'sawtooth', 0.42], [1.5, 'triangle', 0.3], [2.01, 'square', 0.1]].map(([k, t, a]) => { const o = c.createOscillator(), v = c.createGain(); o.type = t; v.gain.value = a; o.connect(v).connect(ws); o.start(); return [o, k]; });
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const gur = (tip, fr, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = tip; fl.frequency.value = fr; fl.Q.value = q; const v = c.createGain(); v.gain.value = 0; s.connect(fl).connect(v).connect(ana); s.start(); return [v, fl]; };
    const or = c.createBufferSource(), ol = c.createBiquadFilter(), og = this.ortam = c.createGain(); or.buffer = b; or.loop = true; ol.type = 'lowpass'; ol.frequency.value = 210; og.gain.value = 0; or.connect(ol).connect(og).connect(u); or.start(); this.sonZil = -9; this.sonMarti = 4;
    this.ruz = gur('bandpass', 500, 0.5); this.las = gur('bandpass', 1150, 5);
  }
  duzey(v) { this.usta.gain.setTargetAtTime(v, this.c.currentTime, 0.05); }
  _ton(fr, tip, bas, sure, gz, son = fr) { const c = this.c, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + bas; o.type = tip; o.frequency.setValueAtTime(fr, t); o.frequency.linearRampToValueAtTime(son, t + sure); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gz, t + 0.02); g.gain.setValueAtTime(gz, t + sure * 0.8); g.gain.linearRampToValueAtTime(0, t + sure); o.connect(g).connect(this.usta); o.start(t); o.stop(t + sure + 0.05); }
  korna(d) { const g = 0.09 / (1 + (d / 22) ** 2); if (g < 0.004) return; const k = 380 + Math.random() * 90, s = 0.18 + Math.random() * 0.4; this._ton(k, 'square', 0, s, g); this._ton(k * 1.26, 'square', 0, s, g * 0.8); }
  zil(d) { const t = this.c.currentTime; if (t - this.sonZil < 2.5) return; this.sonZil = t; const g = 0.12 / (1 + (d / 30) ** 2); for (const b of [0, 0.22, 0.44]) { this._ton(1240, 'sine', b, 0.2, g); this._ton(2010, 'sine', b, 0.13, g * 0.5); } }
  // Tek martı çığlığı: zengin tınılı ses gırtlak gibi iki süzgeçten geçer, perdesi önce çıkar sonra iner
  _ciglik(bas, sure, fr, gz, yan) {
    const c = this.c, t = c.currentTime + bas, o = c.createOscillator(), o2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain(), pan = c.createStereoPanner(); o.type = 'sawtooth'; o2.type = 'square'; for (const [q, k] of [[o, 1], [o2, 2.01]]) { const f = q.frequency; f.setValueAtTime(fr * 0.72 * k, t); f.exponentialRampToValueAtTime(fr * 1.12 * k, t + sure * 0.22); f.linearRampToValueAtTime(fr * k, t + sure * 0.6); f.exponentialRampToValueAtTime(fr * 0.66 * k, t + sure); }
    lfo.frequency.value = 38 + Math.random() * 14; lg.gain.value = fr * 0.045; lfo.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gz, t + sure * 0.14); g.gain.setValueAtTime(gz, t + sure * 0.55); g.gain.exponentialRampToValueAtTime(gz * 0.01, t + sure); const og = c.createGain(); og.gain.value = 0.25; o2.connect(og);
    for (const [f, q, a] of [[1750, 3.5, 1], [3100, 5, 0.55]]) { const b = c.createBiquadFilter(), v = c.createGain(); b.type = 'bandpass'; b.frequency.setValueAtTime(f * 0.8, t); b.frequency.linearRampToValueAtTime(f * 1.12, t + sure * 0.3); b.frequency.linearRampToValueAtTime(f * 0.75, t + sure); b.Q.value = q; v.gain.value = a; o.connect(b); og.connect(b); b.connect(v).connect(g); } pan.pan.value = yan; g.connect(pan).connect(this.usta); for (const q of [o, o2, lfo]) { q.start(t); q.stop(t + sure + 0.05); }
  }
  marti(d, yan = 0) { const g = 0.85 / (1 + (d / 30) ** 2); if (g < 0.012) return; const fr = 820 + Math.random() * 260, R = Math.random(); if (R < 0.45) { let t = 0; const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const s = 0.42 + Math.random() * 0.3; this._ciglik(t, s, fr * (1 - i * 0.03), g, yan); t += s + 0.1 + Math.random() * 0.2; } } else { this._ciglik(0, 0.55, fr, g, yan); const n = 4 + Math.floor(Math.random() * 6); for (let i = 0; i < n; i++) this._ciglik(0.66 + i * 0.235, 0.19, fr * (1.12 - i * 0.022), g * (0.95 - i * 0.05), yan); } } // ikincisi: gülen martı
  duduk(d) { const g = 0.45 / (1 + (d / 120) ** 2); if (g < 0.004) return; for (const [b, s] of [[0, 1.9], [2.3, 0.9]]) for (const [f, a] of [[131, 1], [165, 0.8], [196, 0.55]]) this._ton(f, 'sawtooth', b, s, g * a * 0.35, f * 0.99); } // vapur düdüğü
  sehir(acik, marti, yan) { const t = this.c.currentTime; this.ortam.gain.setTargetAtTime(acik ? 0.16 : 0, t, 0.4); if (acik && marti < 170 && t > this.sonMarti) { this.sonMarti = t + 1.6 + Math.random() * 5; this.marti(marti, yan); } }
  guncelle(acik, a, gaz) {
    const t = this.c.currentTime, y = (p, v, s = 0.05) => p.setTargetAtTime(v, t, s); y(this.ana.gain, acik ? 0.55 : 0, 0.15);
    const hz = 34 + a.devir * 128; for (const [o, k] of this.os) y(o.frequency, hz * k); y(this.f.frequency, 260 + a.devir * 1250 + gaz * 850); y(this.mg.gain, 0.09 + gaz * 0.11 + a.devir * 0.04);
    const V = Math.abs(a.hiz); y(this.ruz[0].gain, Math.min(0.35, V * V * 0.00019)); y(this.ruz[1].frequency, 350 + V * 22); y(this.las[0].gain, a.kayma * 0.5); y(this.las[1].frequency, 950 + a.kayma * 380);
  }
}
