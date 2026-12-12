/* ===== BeatLab – WebAudio-Engine =====
   Alle Sounds werden zur Laufzeit synthetisiert (kein Sample-Download nötig).
   Scheduler mit Lookahead: alle 25 ms werden Steps 120 ms im Voraus geplant,
   damit das Timing trotz JS-Jitter präzise bleibt. */
(function () {
  'use strict';

  class BeatEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuf = null;
      this.timerId = null;
      this.playing = false;
      this.currentStep = 0;
      this.nextTime = 0;
      this.pattern = null;
      this.bpm = 95;
      this.swing = 0;
      this.volume = 0.8;
    }

    /* AudioContext erst beim ersten Play anlegen (Browser verlangen Nutzer-Geste) */
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
        // 1 Sekunde weißes Rauschen als Quelle für Snare/Clap/Hi-Hats
        const len = Math.floor(this.ctx.sampleRate * 1);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    setVolume(v) {
      this.volume = v;
      if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01);
    }

    /* Gefiltertes Rauschen (Snare, Clap, Hi-Hats) */
    noise(t, dur, filterType, freq, q, gain) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.value = freq;
      f.Q.value = q || 1;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t); src.stop(t + dur + 0.05);
    }

    /* Synthetisierter Ton mit Pitch-Hüllkurve (Kick, Bass) */
    tone(t, dur, type, f0, f1, gain) {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.4);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.05);
    }

    playStep(step, t) {
      const tr = this.pattern && this.pattern.tracks;
      if (!tr) return;
      if (tr.kick[step]) this.tone(t, 0.35, 'sine', 150, 42, 1.0);
      if (tr.bass[step]) this.tone(t, 0.7, 'sine', 110, 38, 0.9); // 808-artig
      if (tr.snare[step]) {
        this.noise(t, 0.18, 'bandpass', 1800, 1, 0.7);
        this.tone(t, 0.1, 'triangle', 190, 150, 0.4);
      }
      if (tr.clap[step]) {
        this.noise(t, 0.09, 'bandpass', 1400, 2, 0.5);
        this.noise(t + 0.012, 0.09, 'bandpass', 1400, 2, 0.5);
        this.noise(t + 0.024, 0.22, 'bandpass', 1200, 2, 0.6);
      }
      if (tr.hihat[step]) this.noise(t, 0.05, 'highpass', 7500, 1, 0.3);
      if (tr.openhat[step]) this.noise(t, 0.3, 'highpass', 7500, 1, 0.3);
    }

    tick() {
      const stepDur = 60 / this.bpm / 4;
      while (this.nextTime < this.ctx.currentTime + 0.12) {
        const s = this.currentStep;
        const t = this.nextTime + (s % 2 === 1 ? this.swing * stepDur : 0);
        this.playStep(s, t);
        this.currentStep = (s + 1) % 16;
        this.nextTime += stepDur;
      }
    }

    start(pattern) {
      this.ensure();
      this.pattern = pattern; // Referenz: Änderungen am Pattern gelten sofort
      this.playing = true;
      this.currentStep = 0;
      this.nextTime = this.ctx.currentTime + 0.06;
      this.timerId = setInterval(() => this.tick(), 25);
    }

    stop() {
      this.playing = false;
      if (this.timerId) { clearInterval(this.timerId); this.timerId = null; }
    }
  }

  window.BeatEngine = BeatEngine;
})();
