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
  sehir(acik, deniz) { const t = this.c.currentTime; this.ortam.gain.setTargetAtTime(acik ? 0.16 : 0, t, 0.4); if (acik && deniz && t > this.sonMarti) { this.sonMarti = t + 3 + Math.random() * 9; const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this._ton(1500, 'triangle', i * 0.27, 0.2, 0.014, 980); } }
  guncelle(acik, a, gaz) {
    const t = this.c.currentTime, y = (p, v, s = 0.05) => p.setTargetAtTime(v, t, s); y(this.ana.gain, acik ? 0.55 : 0, 0.15);
    const hz = 34 + a.devir * 128; for (const [o, k] of this.os) y(o.frequency, hz * k); y(this.f.frequency, 260 + a.devir * 1250 + gaz * 850); y(this.mg.gain, 0.09 + gaz * 0.11 + a.devir * 0.04);
    const V = Math.abs(a.hiz); y(this.ruz[0].gain, Math.min(0.35, V * V * 0.00019)); y(this.ruz[1].frequency, 350 + V * 22); y(this.las[0].gain, a.kayma * 0.5); y(this.las[1].frequency, 950 + a.kayma * 380);
  }
}
