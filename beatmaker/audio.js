/* ===== BeatLab – WebAudio-Engine =====
   Alle Sounds werden zur Laufzeit synthetisiert (keine Samples nötig, außer Vox-Aufnahme).
   Die Sound-Primitives arbeiten auf einem beliebigen AudioContext – damit kann derselbe
   Code live (BeatEngine) UND offline für den WAV-Export (renderOffline) laufen. */
(function () {
  'use strict';

  /* 1 Sekunde weißes Rauschen als Quelle für Snare/Clap/Hi-Hats/Perc */
  function makeNoise(ctx) {
    const len = Math.floor(ctx.sampleRate * 1);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /* Reverb-Impuls: abklingendes Stereo-Rauschen */
  function makeImpulse(ctx, seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
      }
    }
    return buf;
  }

  /* Gefiltertes Rauschen */
  function noise(ctx, dest, noiseBuf, t, dur, filterType, freq, q, gain) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    f.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t); src.stop(t + dur + 0.05);
  }

  /* Synthetisierter Ton mit Pitch-Hüllkurve */
  function tone(ctx, dest, t, dur, type, f0, f1, gain) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /* Einen Step des Patterns rendern (live oder offline) */
  function playStep(ctx, dest, noiseBuf, pattern, step, t, opts) {
    const tr = pattern && pattern.tracks;
    if (!tr) return;
    const m = opts.muted || {};
    if (tr.kick[step] && !m.kick) tone(ctx, dest, t, 0.35, 'sine', 150, 42, 1.0);
    if (tr.bass[step] && !m.bass) {
      const f = 110 * Math.pow(2, ((opts.bassSemi || 0) / 12));
      tone(ctx, dest, t, 0.7, 'sine', f, f * 0.35, 0.9); // 808-artig
    }
    if (tr.snare[step] && !m.snare) {
      noise(ctx, dest, noiseBuf, t, 0.18, 'bandpass', 1800, 1, 0.7);
      tone(ctx, dest, t, 0.1, 'triangle', 190, 150, 0.4);
    }
    if (tr.clap[step] && !m.clap) {
      noise(ctx, dest, noiseBuf, t, 0.09, 'bandpass', 1400, 2, 0.5);
      noise(ctx, dest, noiseBuf, t + 0.012, 0.09, 'bandpass', 1400, 2, 0.5);
      noise(ctx, dest, noiseBuf, t + 0.024, 0.22, 'bandpass', 1200, 2, 0.6);
    }
    if (tr.hihat[step] && !m.hihat) noise(ctx, dest, noiseBuf, t, 0.05, 'highpass', 7500, 1, 0.3);
    if (tr.openhat[step] && !m.openhat) noise(ctx, dest, noiseBuf, t, 0.3, 'highpass', 7500, 1, 0.3);
    if (tr.tom[step] && !m.tom) tone(ctx, dest, t, 0.18, 'sine', 240, 95, 0.7);
    if (tr.perc[step] && !m.perc) noise(ctx, dest, noiseBuf, t, 0.12, 'bandpass', 950, 3, 0.5);
    if (tr.vox && tr.vox[step] && !m.vox && opts.voxBuf) {
      const src = ctx.createBufferSource();
      src.buffer = opts.voxBuf;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.9, t);
      src.connect(g); g.connect(dest);
      src.start(t); src.stop(t + opts.voxBuf.duration + 0.05);
    }
  }

  /* Master-Kette mit optionalem Hall aufbauen; liefert { bus, setReverb } */
  function buildMaster(ctx, destination, volume, reverbOn, reverbWet) {
    const bus = ctx.createGain();
    bus.gain.value = volume;
    const dry = ctx.createGain();
    dry.gain.value = 1;
    bus.connect(dry);
    dry.connect(destination);
    const verb = ctx.createConvolver();
    verb.buffer = makeImpulse(ctx, 1.5);
    const wet = ctx.createGain();
    wet.gain.value = reverbOn ? reverbWet : 0;
    bus.connect(verb);
    verb.connect(wet);
    wet.connect(destination);
    return {
      bus: bus,
      setReverb: function (on, w) {
        wet.gain.setTargetAtTime(on ? w : 0, ctx.currentTime, 0.05);
        dry.gain.setTargetAtTime(on ? 1 - w * 0.5 : 1, ctx.currentTime, 0.05);
      },
    };
  }

  /* ===== Live-Engine: Scheduler mit Lookahead ===== */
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
      this.muted = {};
      this.bassSemi = 0;
      this.voxBuf = null;
      this.reverbOn = false;
      this.reverbWet = 0.25;
    }

    /* AudioContext erst beim ersten Play anlegen (Browser verlangen Nutzer-Geste) */
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.master = buildMaster(this.ctx, this.ctx.destination, this.volume, this.reverbOn, this.reverbWet);
        this.noiseBuf = makeNoise(this.ctx);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    setVolume(v) {
      this.volume = v;
      if (this.ctx) this.master.bus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01);
    }

    setReverb(on, wet) {
      this.reverbOn = on;
      this.reverbWet = wet;
      if (this.ctx) this.master.setReverb(on, wet);
    }

    setVoxBuffer(buf) { this.voxBuf = buf; }

    tick() {
      const stepDur = 60 / this.bpm / 4;
      while (this.nextTime < this.ctx.currentTime + 0.12) {
        const s = this.currentStep;
        const t = this.nextTime + (s % 2 === 1 ? this.swing * stepDur : 0);
        playStep(this.ctx, this.master.bus, this.noiseBuf, this.pattern, s, t, {
          muted: this.muted, bassSemi: this.bassSemi, voxBuf: this.voxBuf,
        });
        this.currentStep = (s + 1) % 16;
        this.nextTime += stepDur;
      }
    }

    start(pattern) {
      this.ensure();
      this.pattern = pattern; // Referenz: Pattern-Änderungen gelten sofort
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

  /* ===== Offline-Rendering für WAV-Export ===== */
  async function renderOffline(pattern, opts) {
    const loops = opts.loops || 2;
    const stepDur = 60 / pattern.bpm / 4;
    const totalSteps = loops * 16;
    const sr = 44100;
    const seconds = totalSteps * stepDur + 1.5; // + Nachhall
    const off = new OfflineAudioContext(2, Math.ceil(seconds * sr), sr);
    const master = buildMaster(off, off.destination, opts.volume == null ? 0.8 : opts.volume, !!opts.reverbOn, opts.reverbWet || 0.25);
    const nb = makeNoise(off);
    for (let s = 0; s < totalSteps; s++) {
      const t = s * stepDur + ((s % 16) % 2 === 1 ? (opts.swing || 0) * stepDur : 0);
      playStep(off, master.bus, nb, pattern, s % 16, t, {
        muted: opts.muted || {}, bassSemi: opts.bassSemi || 0, voxBuf: opts.voxBuf || null,
      });
    }
    return await off.startRendering();
  }

  /* AudioBuffer -> WAV-Blob (16-bit PCM) */
  function bufferToWav(buf) {
    const numCh = buf.numberOfChannels;
    const sr = buf.sampleRate;
    const len = buf.length;
    const bytes = 44 + len * numCh * 2;
    const ab = new ArrayBuffer(bytes);
    const v = new DataView(ab);
    function ws(offset, s) { for (let i = 0; i < s.length; i++) v.setUint8(offset + i, s.charCodeAt(i)); }
    ws(0, 'RIFF'); v.setUint32(4, bytes - 8, true); ws(8, 'WAVE');
    ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, numCh, true); v.setUint32(24, sr, true);
    v.setUint32(28, sr * numCh * 2, true); v.setUint16(32, numCh * 2, true); v.setUint16(34, 16, true);
    ws(36, 'data'); v.setUint32(40, len * numCh * 2, true);
    const chs = [];
    for (let c = 0; c < numCh; c++) chs.push(buf.getChannelData(c));
    let o = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < numCh; c++) {
        const s = Math.max(-1, Math.min(1, chs[c][i]));
        v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
        o += 2;
      }
    }
    return new Blob([ab], { type: 'audio/wav' });
  }

  window.BeatAudio = {
    BeatEngine: BeatEngine,
    renderOffline: renderOffline,
    bufferToWav: bufferToWav,
  };
})();
