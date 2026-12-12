/* ===== BeatLab – UI, Persistenz (localStorage), Vox (Aufnahme/Sprache), Export ===== */
(function () {
  'use strict';

  const L = window.BeatLogic;
  const A = window.BeatAudio;
  const $ = function (s) { return document.querySelector(s); };
  const engine = new A.BeatEngine();
  const STORE_KEY = 'beatlab.v2';
  const OLD_KEY = 'beatlab.v1';

  const state = {
    pattern: L.createEmptyPattern(L.DEFAULT_BPM),
    swing: 0,
    muted: {},        // track -> true
    bassSemi: 0,
    reverbOn: false,
    reverbWet: 0.25,
    voxMode: 'say',   // 'say' | 'rec'
    voxText: '',
    voicePitch: 1,
    voiceRate: 1,
    saved: {},        // name -> pattern
    voxRecB64: null,  // Base64 der Aufnahme
  };

  let mediaRec = null;
  let recChunks = [];
  let recording = false;
  let wordIdx = 0;
  let lastStep = -1;

  /* ---------- Persistenz ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY) || localStorage.getItem(OLD_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      const p = L.deserialize(JSON.stringify(d.pattern));
      if (p) state.pattern = p;
      state.swing = Math.min(0.6, Math.max(0, Number(d.swing) || 0));
      if (d.muted && typeof d.muted === 'object') state.muted = d.muted;
      state.bassSemi = Math.min(12, Math.max(-12, Number(d.bassSemi) || 0));
      state.reverbOn = !!d.reverbOn;
      state.reverbWet = Math.min(1, Math.max(0, Number(d.reverbWet) || 0));
      state.voxMode = d.voxMode === 'rec' ? 'rec' : 'say';
      state.voxText = String(d.voxText || '');
      state.voicePitch = Number(d.voicePitch) || 1;
      state.voiceRate = Number(d.voiceRate) || 1;
      if (d.saved && typeof d.saved === 'object') state.saved = d.saved;
      if (typeof d.voxRecB64 === 'string') state.voxRecB64 = d.voxRecB64;
    } catch (e) { console.warn('Konnte Speicher nicht laden:', e); }
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        pattern: state.pattern, swing: state.swing, muted: state.muted,
        bassSemi: state.bassSemi, reverbOn: state.reverbOn, reverbWet: state.reverbWet,
        voxMode: state.voxMode, voxText: state.voxText,
        voicePitch: state.voicePitch, voiceRate: state.voiceRate,
        saved: state.saved, voxRecB64: state.voxRecB64,
      }));
    } catch (e) { console.warn('Speichern fehlgeschlagen:', e); }
  }

  /* Base64 <-> ArrayBuffer (für die gespeicherte Aufnahme) */
  function b64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  function arrayBufferToB64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  /* ---------- Step-Grid ---------- */
  function buildGrid() {
    const grid = $('#grid');
    grid.innerHTML = '';
    L.TRACKS.forEach(function (track) {
      const row = document.createElement('div');
      row.className = 'track-row';
      row.dataset.track = track;

      const label = document.createElement('div');
      label.className = 'track-label' + (state.muted[track] ? ' muted' : '');
      label.textContent = L.TRACK_LABELS[track];
      label.title = 'Klicken = Spur stumm/laut';
      label.addEventListener('click', function () {
        state.muted[track] = !state.muted[track];
        engine.muted = state.muted;
        label.classList.toggle('muted', !!state.muted[track]);
        save();
      });
      row.appendChild(label);

      const steps = document.createElement('div');
      steps.className = 'steps';
      for (let i = 0; i < L.STEPS; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'step' + (i % 4 === 0 ? ' beat' : '');
        b.dataset.step = String(i);
        b.setAttribute('aria-label', L.TRACK_LABELS[track] + ', Step ' + (i + 1));
        b.addEventListener('click', function () {
          const on = L.toggleStep(state.pattern, track, i);
          b.classList.toggle('on', on);
          save();
        });
        steps.appendChild(b);
      }
      row.appendChild(steps);
      grid.appendChild(row);
    });
  }

  function renderGrid() {
    document.querySelectorAll('.track-row').forEach(function (row) {
      const track = row.dataset.track;
      row.querySelector('.track-label').classList.toggle('muted', !!state.muted[track]);
      row.querySelectorAll('.step').forEach(function (b) {
        b.classList.toggle('on', !!state.pattern.tracks[track][Number(b.dataset.step)]);
      });
    });
  }

  /* ---------- Transport ---------- */
  function updatePlayBtn() {
    $('#playBtn').textContent = engine.playing ? '⏸' : '▶';
    $('#playBtn').classList.toggle('playing', engine.playing);
  }

  function togglePlay() {
    if (engine.playing) {
      engine.stop();
      window.speechSynthesis && window.speechSynthesis.cancel();
      lastStep = -1;
    } else {
      engine.bpm = state.pattern.bpm;
      engine.swing = state.swing;
      engine.start(state.pattern);
    }
    updatePlayBtn();
  }

  /* Bevorzugt deutsche Stimme wählen, sonst erste verfügbare */
  function pickVoice() {
    if (!window.speechSynthesis) return null;
    const vs = window.speechSynthesis.getVoices();
    if (!vs.length) return null;
    return vs.find(function (v) { return /^de/i.test(v.lang); }) || vs[0];
  }

  function speak(text) {
    if (!window.speechSynthesis || !text) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = state.voicePitch;
    u.rate = state.voiceRate;
    u.lang = 'de-DE';
    const v = pickVoice();
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
    return true;
  }

  /* Pro Step: Vox-Sprechmodus anspringen */
  function onStep(s) {
    if (state.voxMode === 'say' && state.pattern.tracks.vox[s] && window.speechSynthesis) {
      const words = L.wordSplit(state.voxText);
      if (words.length) {
        speak(words[wordIdx % words.length]);
        wordIdx++;
      }
    }
  }

  /* Playhead + Step-Events */
  function raf() {
    if (engine.playing) {
      const s = engine.currentStep;
      document.querySelectorAll('.step.playhead').forEach(function (el) { el.classList.remove('playhead'); });
      document.querySelectorAll('.track-row').forEach(function (row) {
        const el = row.querySelector('.step[data-step="' + s + '"]');
        if (el) el.classList.add('playhead');
      });
      if (s !== lastStep) { lastStep = s; onStep(s); }
    }
    requestAnimationFrame(raf);
  }

  /* ---------- Vox: Aufnahme ---------- */
  function setRecStatus(msg) { $('#recStatus').textContent = msg; }

  async function toggleRecording() {
    if (recording) {
      mediaRec.stop();
      recording = false;
      $('#recBtn').textContent = '⏺ Aufnehmen';
      $('#recBtn').classList.remove('recording');
      setRecStatus('verarbeite …');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRec = new MediaRecorder(stream);
      recChunks = [];
      mediaRec.ondataavailable = function (e) { if (e.data.size) recChunks.push(e.data); };
      mediaRec.onstop = async function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        try {
          const blob = new Blob(recChunks, { type: mediaRec.mimeType || 'audio/webm' });
          const ab = await blob.arrayBuffer();
          engine.ensure();
          engine.setVoxBuffer(await engine.ctx.decodeAudioData(ab));
          state.voxRecB64 = arrayBufferToB64(ab);
          save();
          setRecStatus('Aufnahme gespeichert (' + (ab.byteLength / 1024).toFixed(0) + ' KB) – Vox-Steps spielen sie ab');
        } catch (e) {
          setRecStatus('Fehler: Aufnahme konnte nicht dekodiert werden');
          console.warn(e);
        }
      };
      mediaRec.start();
      recording = true;
      $('#recBtn').textContent = '⏹ Stop';
      $('#recBtn').classList.add('recording');
      setRecStatus('Aufnahme läuft …');
    } catch (e) {
      setRecStatus('Mikrofon nicht verfügbar (erlauben/HTTPS nötig)');
      console.warn(e);
    }
  }

  async function restoreRecording() {
    if (!state.voxRecB64) return;
    try {
      engine.ensure();
      engine.setVoxBuffer(await engine.ctx.decodeAudioData(b64ToArrayBuffer(state.voxRecB64)));
      setRecStatus('Aufnahme geladen (' + (state.voxRecB64.length * 3 / 4 / 1024).toFixed(0) + ' KB)');
    } catch (e) { console.warn('Aufnahme konnte nicht geladen werden:', e); }
  }

  /* ---------- Vox: Modus ---------- */
  function syncVoxMode() {
    const say = state.voxMode === 'say';
    $('#voxText').classList.toggle('hidden', !say);
    $('#voicePitch').parentElement.classList.toggle('hidden', !say);
    $('#voiceRate').parentElement.classList.toggle('hidden', !say);
    $('#recBtn').classList.toggle('hidden', say);
    $('#testVoiceBtn').classList.toggle('hidden', !say);
  }

  /* Sprachausgabe prüfen und Stimmen "aufwärmen" (lädt asynchron) */
  function initSpeech() {
    if (!('speechSynthesis' in window)) {
      setRecStatus('⚠ Sprachausgabe wird von diesem Browser nicht unterstützt – bitte Chrome oder Edge verwenden');
      return;
    }
    const update = function () {
      const n = window.speechSynthesis.getVoices().length;
      setRecStatus('Stimme bereit (' + n + ' Stimmen verfügbar' + (pickVoice() ? ', Deutsch erkannt' : '') + ')');
    };
    window.speechSynthesis.onvoiceschanged = update;
    update();
  }

  /* ---------- Presets & Gespeicherte Patterns ---------- */
  function fillPresetSelect() {
    const sel = $('#presetSelect');
    sel.innerHTML = '<option value="">Preset wählen …</option>';
    Object.keys(L.PRESETS).forEach(function (name) {
      const o = document.createElement('option');
      o.value = name; o.textContent = name;
      sel.appendChild(o);
    });
  }

  function fillVoxPresets() {
    const sel = $('#voxPresetSelect');
    if (!sel) return;
    if (sel.options.length > 1) return; // schon statisch im HTML befüllt
    sel.innerHTML = '<option value="">Vocal-Preset …</option>';
    L.VOX_PRESETS.forEach(function (p, i) {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = p.name;
      sel.appendChild(o);
    });
  }

  function fillSavedSelect() {
    const sel = $('#savedSelect');
    sel.innerHTML = '<option value="">Gespeichert …</option>';
    Object.keys(state.saved).forEach(function (name) {
      const o = document.createElement('option');
      o.value = name; o.textContent = name;
      sel.appendChild(o);
    });
  }

  function syncControlsFromPattern() {
    $('#bpm').value = String(state.pattern.bpm);
    $('#bpmVal').textContent = String(state.pattern.bpm);
    engine.bpm = state.pattern.bpm;
  }

  function syncStudioControls() {
    $('#swing').value = String(Math.round(state.swing * 100));
    $('#swingVal').textContent = Math.round(state.swing * 100) + '%';
    $('#bassSemi').value = String(state.bassSemi);
    $('#semiVal').textContent = (state.bassSemi >= 0 ? '+' : '') + state.bassSemi;
    $('#reverbOn').checked = state.reverbOn;
    $('#reverbWet').value = String(Math.round(state.reverbWet * 100));
    $('#voxMode').value = state.voxMode;
    $('#voxText').value = state.voxText;
    $('#voicePitch').value = String(state.voicePitch);
    $('#voiceRate').value = String(state.voiceRate);
    engine.muted = state.muted;
    engine.bassSemi = state.bassSemi;
    engine.swing = state.swing;
    engine.setReverb(state.reverbOn, state.reverbWet);
    syncVoxMode();
  }

  /* ---------- WAV-Export ---------- */
  async function exportWav() {
    const btn = $('#exportBtn');
    btn.disabled = true;
    btn.textContent = '⏳ rendert …';
    try {
      const buf = await A.renderOffline(state.pattern, {
        loops: 2,
        swing: state.swing,
        bassSemi: state.bassSemi,
        muted: state.muted,
        voxBuf: engine.voxBuf,
        volume: engine.volume,
        reverbOn: state.reverbOn,
        reverbWet: state.reverbWet,
      });
      const wav = A.bufferToWav(buf);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(wav);
      a.download = 'beatlab-' + state.pattern.bpm + 'bpm.wav';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      btn.textContent = '✅ WAV gespeichert';
    } catch (e) {
      console.warn(e);
      btn.textContent = '❌ Fehler beim Export';
    }
    setTimeout(function () { btn.disabled = false; btn.textContent = '⬇ WAV exportieren (2 Takte)'; }, 2000);
  }

  /* ---------- Events ---------- */
  function bindControls() {
    $('#playBtn').addEventListener('click', togglePlay);
    document.addEventListener('keydown', function (ev) {
      const tag = document.activeElement && document.activeElement.tagName;
      if (ev.code === 'Space' && tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'BUTTON') {
        ev.preventDefault();
        togglePlay();
      }
    });

    $('#bpm').addEventListener('input', function () {
      state.pattern.bpm = L.clampBpm($('#bpm').value);
      engine.bpm = state.pattern.bpm;
      $('#bpmVal').textContent = String(state.pattern.bpm);
      save();
    });
    $('#swing').addEventListener('input', function () {
      state.swing = Number($('#swing').value) / 100;
      engine.swing = state.swing;
      $('#swingVal').textContent = $('#swing').value + '%';
      save();
    });
    $('#volume').addEventListener('input', function () {
      engine.ensure();
      engine.setVolume(Number($('#volume').value) / 100);
    });

    $('#loadPreset').addEventListener('click', function () {
      const p = L.loadPreset($('#presetSelect').value);
      if (!p) return;
      state.pattern = p;
      syncControlsFromPattern();
      renderGrid();
      save();
    });
    $('#randomBtn').addEventListener('click', function () {
      L.randomize(state.pattern, 0.28);
      renderGrid();
      save();
    });
    $('#clearBtn').addEventListener('click', function () {
      L.clearPattern(state.pattern);
      renderGrid();
      save();
    });
    $('#saveBtn').addEventListener('click', function () {
      const name = $('#saveName').value.trim();
      if (!name) {
        $('#saveName').classList.add('shake');
        setTimeout(function () { $('#saveName').classList.remove('shake'); }, 400);
        return;
      }
      state.saved[name] = JSON.parse(L.serialize(state.pattern));
      fillSavedSelect();
      $('#savedSelect').value = name;
      $('#saveName').value = '';
      save();
    });
    $('#loadSaved').addEventListener('click', function () {
      const name = $('#savedSelect').value;
      const p = L.deserialize(JSON.stringify(state.saved[name] || null));
      if (!p) return;
      state.pattern = p;
      syncControlsFromPattern();
      renderGrid();
      save();
    });
    $('#deleteSaved').addEventListener('click', function () {
      const name = $('#savedSelect').value;
      if (name && state.saved[name]) {
        delete state.saved[name];
        fillSavedSelect();
        save();
      }
    });

    // Vox
    $('#voxMode').addEventListener('change', function () {
      state.voxMode = $('#voxMode').value;
      syncVoxMode();
      save();
    });
    $('#voxPresetSelect').addEventListener('change', function () {
      const p = L.VOX_PRESETS[Number($('#voxPresetSelect').value)];
      if (!p) return;
      // Preset nur im Sprech-Modus sinnvoll -> automatisch umschalten
      state.voxMode = 'say';
      $('#voxMode').value = 'say';
      syncVoxMode();
      state.voxText = p.text;
      $('#voxText').value = p.text;
      wordIdx = 0;
      save();
    });
    $('#recBtn').addEventListener('click', toggleRecording);
    $('#testVoiceBtn').addEventListener('click', function () {
      const words = L.wordSplit(state.voxText);
      const ok = speak(words.length ? words.join(' ') : (L.VOX_PRESETS[0].text));
      setRecStatus(ok ? '▶ Spricht … (Systemlautstärke prüfen!)' : '⚠ Keine Sprachausgabe verfügbar');
    });
    $('#voxText').addEventListener('input', function () {
      state.voxText = $('#voxText').value;
      wordIdx = 0;
      save();
    });
    $('#voicePitch').addEventListener('input', function () {
      state.voicePitch = Number($('#voicePitch').value);
      save();
    });
    $('#voiceRate').addEventListener('input', function () {
      state.voiceRate = Number($('#voiceRate').value);
      save();
    });

    // FX & Export
    $('#reverbOn').addEventListener('change', function () {
      state.reverbOn = $('#reverbOn').checked;
      engine.ensure();
      engine.setReverb(state.reverbOn, state.reverbWet);
      save();
    });
    $('#reverbWet').addEventListener('input', function () {
      state.reverbWet = Number($('#reverbWet').value) / 100;
      engine.ensure();
      engine.setReverb(state.reverbOn, state.reverbWet);
      save();
    });
    $('#bassSemi').addEventListener('input', function () {
      state.bassSemi = Number($('#bassSemi').value);
      engine.bassSemi = state.bassSemi;
      $('#semiVal').textContent = (state.bassSemi >= 0 ? '+' : '') + state.bassSemi;
      save();
    });
    $('#exportBtn').addEventListener('click', exportWav);
  }

  /* ---------- Start ---------- */
  function init() {
    load();
    buildGrid();
    renderGrid();
    fillPresetSelect();
    fillVoxPresets();
    fillSavedSelect();
    syncControlsFromPattern();
    syncStudioControls();
    bindControls();
    updatePlayBtn();
    initSpeech();
    restoreRecording();
    requestAnimationFrame(raf);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
