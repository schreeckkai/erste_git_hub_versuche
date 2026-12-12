/* ===== BeatLab – UI, Persistenz (localStorage), Playhead-Visualisierung ===== */
(function () {
  'use strict';

  const L = window.BeatLogic;
  const $ = function (s) { return document.querySelector(s); };
  const engine = new window.BeatEngine();
  const STORE_KEY = 'beatlab.v1';

  const state = {
    pattern: L.createEmptyPattern(L.DEFAULT_BPM),
    swing: 0,
    saved: {}, // name -> pattern
  };

  /* ---------- Persistenz ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      const p = L.deserialize(JSON.stringify(d.pattern));
      if (p) state.pattern = p;
      state.swing = Math.min(0.6, Math.max(0, Number(d.swing) || 0));
      if (d.saved && typeof d.saved === 'object') state.saved = d.saved;
    } catch (e) { console.warn('Konnte Speicher nicht laden:', e); }
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        pattern: state.pattern, swing: state.swing, saved: state.saved,
      }));
    } catch (e) { console.warn('Speichern fehlgeschlagen:', e); }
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
      label.className = 'track-label';
      label.textContent = L.TRACK_LABELS[track];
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
    } else {
      engine.bpm = state.pattern.bpm;
      engine.swing = state.swing;
      engine.start(state.pattern);
    }
    updatePlayBtn();
  }

  /* Playhead: hebt pro rAF-Frame den aktuellen Step hervor */
  function raf() {
    if (engine.playing) {
      document.querySelectorAll('.step.playhead').forEach(function (el) { el.classList.remove('playhead'); });
      document.querySelectorAll('.track-row').forEach(function (row) {
        const el = row.querySelector('.step[data-step="' + engine.currentStep + '"]');
        if (el) el.classList.add('playhead');
      });
    }
    requestAnimationFrame(raf);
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
  }

  /* ---------- Start ---------- */
  function init() {
    load();
    buildGrid();
    renderGrid();
    fillPresetSelect();
    fillSavedSelect();
    syncControlsFromPattern();
    $('#swing').value = String(Math.round(state.swing * 100));
    $('#swingVal').textContent = Math.round(state.swing * 100) + '%';
    engine.swing = state.swing;
    bindControls();
    updatePlayBtn();
    requestAnimationFrame(raf);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
