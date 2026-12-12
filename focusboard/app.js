/* ===== FocusBoard – UI, localStorage, Timer, Chart, Confetti ===== */
(function () {
  'use strict';

  const L = window.FBLogic;
  const $ = function (sel) { return document.querySelector(sel); };
  const $$ = function (sel) { return Array.from(document.querySelectorAll(sel)); };

  const STORE_KEY = 'focusboard.v1';
  const PROG_R = 52;
  const PROG_C = 2 * Math.PI * PROG_R;
  const TIMER_R = 110;
  const TIMER_C = 2 * Math.PI * TIMER_R;

  const state = {
    tasks: [],
    filter: 'all',
    priority: 'medium',
    view: 'today',
    sessionsToday: 0,
    timer: {
      mode: 'focus',
      remaining: L.POMODORO_MODES.focus.seconds,
      total: L.POMODORO_MODES.focus.seconds,
      running: false,
      endAt: null,
      tickId: null,
    },
  };

  /* ---------- Persistenz ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (Array.isArray(data.tasks)) state.tasks = data.tasks;
      // Zähler der Fokus-Sessions gilt nur für den gespeicherten Tag
      state.sessionsToday = data.sessionsDate === L.todayKey() ? (data.sessionsToday | 0) : 0;
    } catch (err) {
      console.warn('Gespeicherte Daten konnten nicht geladen werden:', err);
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        tasks: state.tasks,
        sessionsToday: state.sessionsToday,
        sessionsDate: L.todayKey(),
      }));
    } catch (err) {
      console.warn('Speichern fehlgeschlagen:', err);
    }
  }

  /* ---------- Header ---------- */
  function renderHeader() {
    const now = new Date();
    $('#todayDate').textContent = now.toLocaleDateString('de-DE', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
    $('#streakCount').textContent = String(L.computeStats(state.tasks, now).streak);
  }

  /* ---------- Ansicht: Heute ---------- */
  function renderProgress() {
    const total = state.tasks.length;
    const done = state.tasks.filter(function (t) { return t.done; }).length;
    const pct = total ? done / total : 0;
    $('#progressText').textContent = done + ' von ' + total + ' erledigt';
    $('#ringPct').textContent = Math.round(pct * 100) + '%';
    $('#progressHint').textContent =
      total === 0 ? 'Lege los – füge deine erste Aufgabe hinzu!' :
      pct === 1 ? 'Alles erledigt – stark! 🎉' :
      Math.round(pct * 100) + ' % geschafft';
    const circle = $('#progressFg');
    circle.style.strokeDasharray = String(PROG_C);
    circle.style.strokeDashoffset = String(PROG_C * (1 - pct));
  }

  function renderTasks() {
    const list = $('#taskList');
    list.innerHTML = '';
    const visible = L.sortTasks(L.filterTasks(state.tasks, state.filter));
    $('#emptyState').style.display = visible.length ? 'none' : 'block';

    visible.forEach(function (task) {
      const li = document.createElement('li');
      li.className = 'task prio-' + task.priority + (task.done ? ' done' : '');
      li.dataset.id = task.id;

      const check = document.createElement('button');
      check.className = 'check';
      check.type = 'button';
      check.textContent = task.done ? '✓' : '';
      check.setAttribute('aria-label', task.done ? 'Als offen markieren' : 'Als erledigt markieren');

      const text = document.createElement('span');
      text.className = 'task-text';
      text.textContent = task.text; // textContent: XSS-sicher

      const meta = document.createElement('div');
      meta.className = 'task-meta';
      const badge = document.createElement('span');
      badge.className = 'badge prio-' + task.priority;
      badge.textContent = L.PRIORITY_LABEL[task.priority] || task.priority;
      meta.appendChild(badge);

      const del = document.createElement('button');
      del.className = 'delete';
      del.type = 'button';
      del.textContent = '🗑';
      del.title = 'Aufgabe löschen';
      del.setAttribute('aria-label', 'Aufgabe löschen');

      check.addEventListener('click', function () { toggleTask(task.id); });
      del.addEventListener('click', function () { removeTask(task.id); });

      li.appendChild(check);
      li.appendChild(text);
      li.appendChild(meta);
      li.appendChild(del);
      list.appendChild(li);
    });
  }

  function toggleTask(id) {
    const before = state.tasks.filter(function (t) { return t.done; }).length;
    L.toggleTask(state.tasks, id);
    const after = state.tasks.filter(function (t) { return t.done; }).length;
    if (after > before) {
      const total = state.tasks.length;
      launchConfetti(total > 0 && after === total ? 160 : 24);
    }
    save();
    renderAll();
  }

  function removeTask(id) {
    state.tasks = state.tasks.filter(function (t) { return t.id !== id; });
    save();
    renderAll();
  }

  /* ---------- Formular & Filter ---------- */
  function bindForm() {
    $$('.prio').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.priority = btn.dataset.prio;
        $$('.prio').forEach(function (b) { b.classList.toggle('active', b === btn); });
      });
    });

    $('#taskForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const input = $('#taskInput');
      const task = L.createTask(input.value, state.priority);
      if (!task) {
        input.classList.add('shake');
        setTimeout(function () { input.classList.remove('shake'); }, 400);
        input.focus();
        return;
      }
      state.tasks.push(task);
      input.value = '';
      input.focus();
      save();
      renderAll();
      launchConfetti(10);
    });

    $$('#filters .chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.filter = chip.dataset.filter;
        $$('#filters .chip').forEach(function (c) { c.classList.toggle('active', c === chip); });
        renderTasks();
      });
    });
  }

  /* ---------- Tabs ---------- */
  function bindTabs() {
    $$('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        state.view = tab.dataset.view;
        $$('.tab').forEach(function (t) { t.classList.toggle('active', t === tab); });
        $$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + state.view); });
        if (state.view === 'stats') renderStats();
      });
    });
  }

  /* ---------- Fokus-Timer ---------- */
  function renderTimer() {
    const t = state.timer;
    $('#timerDisplay').textContent = L.formatTime(t.remaining);
    const fg = $('#timerFg');
    fg.style.strokeDasharray = String(TIMER_C);
    fg.style.strokeDashoffset = String(TIMER_C * (1 - (t.total ? t.remaining / t.total : 0)));
    $('#timerStart').textContent = t.running ? 'Pause' : (t.remaining < t.total ? 'Weiter' : 'Start');
    $('#sessionsToday').textContent = String(state.sessionsToday);
  }

  function stopTimer() {
    state.timer.running = false;
    if (state.timer.tickId) { clearInterval(state.timer.tickId); state.timer.tickId = null; }
  }

  function setMode(mode) {
    stopTimer();
    state.timer.mode = mode;
    state.timer.total = L.POMODORO_MODES[mode].seconds;
    state.timer.remaining = state.timer.total;
    $$('.mode').forEach(function (m) { m.classList.toggle('active', m.dataset.mode === mode); });
    renderTimer();
  }

  function tick() {
    const t = state.timer;
    t.remaining = Math.max(0, Math.round((t.endAt - Date.now()) / 1000));
    renderTimer();
    if (t.remaining <= 0) {
      stopTimer();
      onTimerFinished();
    }
  }

  function toggleTimer() {
    const t = state.timer;
    if (t.running) {
      stopTimer();
      t.remaining = Math.max(0, Math.round((t.endAt - Date.now()) / 1000));
      renderTimer();
      return;
    }
    t.running = true;
    t.endAt = Date.now() + t.remaining * 1000;
    t.tickId = setInterval(tick, 250);
    renderTimer();
  }

  function onTimerFinished() {
    beep();
    const wasFocus = state.timer.mode === 'focus';
    if (wasFocus) {
      state.sessionsToday += 1;
      save();
      launchConfetti(60);
    }
    setMode(L.nextModeAfterCompletion(state.timer.mode, state.sessionsToday));
  }

  /* Kurzer Ton per WebAudio, wenn der Timer abläuft */
  function beep() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
      osc.start();
      osc.stop(ctx.currentTime + 0.7);
    } catch (err) { /* Audio nicht verfügbar – ignorieren */ }
  }

  function bindTimer() {
    $$('.mode').forEach(function (btn) {
      btn.addEventListener('click', function () { setMode(btn.dataset.mode); });
    });
    $('#timerStart').addEventListener('click', toggleTimer);
    $('#timerReset').addEventListener('click', function () { setMode(state.timer.mode); });
  }

  /* ---------- Statistik ---------- */
  function renderStats() {
    const stats = L.computeStats(state.tasks, new Date());
    $('#statTotal').textContent = String(stats.total);
    $('#statDone').textContent = String(stats.done);
    $('#statStreak').textContent = String(stats.streak);
    $('#statBest').textContent = String(stats.best);
    drawWeekChart(stats.perDay);
  }

  function drawWeekChart(perDay) {
    const canvas = $('#weekChart');
    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth || 640;
    const cssH = 260;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.height = cssH + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const padL = 34, padB = 28, padT = 18, padR = 10;
    const innerW = cssW - padL - padR;
    const innerH = cssH - padT - padB;
    const max = Math.max(1, Math.max.apply(null, perDay.map(function (d) { return d.count; })));
    const slot = innerW / perDay.length;
    const barW = Math.min(46, slot - 12);

    // Gitterlinien + Achsenbeschriftung
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.fillStyle = 'rgba(236,238,251,0.55)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    const steps = Math.min(max, 5);
    for (let i = 0; i <= steps; i++) {
      const y = padT + innerH - (innerH * i / steps);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(cssW - padR, y);
      ctx.stroke();
      ctx.fillText(String(Math.round(max * i / steps)), padL - 8, y + 4);
    }

    // Balken
    perDay.forEach(function (d, i) {
      const x = padL + slot * i + (slot - barW) / 2;
      const h = (d.count / max) * innerH;
      const y = padT + innerH - h;
      const isToday = i === perDay.length - 1;
      const grad = ctx.createLinearGradient(0, y, 0, padT + innerH);
      grad.addColorStop(0, isToday ? '#8b7bff' : 'rgba(139,123,255,0.55)');
      grad.addColorStop(1, isToday ? '#45d0c0' : 'rgba(69,208,192,0.25)');
      ctx.fillStyle = grad;
      roundRect(ctx, x, h > 0 ? y : padT + innerH - 2, barW, Math.max(2, h), 8);
      ctx.fill();
      ctx.textAlign = 'center';
      if (d.count > 0) {
        ctx.fillStyle = 'rgba(236,238,251,0.85)';
        ctx.fillText(String(d.count), x + barW / 2, y - 6);
      }
      ctx.fillStyle = isToday ? '#eceefb' : 'rgba(152,160,189,0.9)';
      ctx.fillText(L.dayLabel(d.key) + (isToday ? ' (heute)' : ''), x + barW / 2, cssH - 8);
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  /* ---------- Confetti ---------- */
  let confettiRAF = null;
  function launchConfetti(amount) {
    const canvas = $('#confetti');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#8b7bff', '#45d0c0', '#ffb454', '#ff5c7a', '#4d9fff', '#ffffff'];
    const parts = [];
    for (let i = 0; i < amount; i++) {
      parts.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.3,
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        vy: 2 + Math.random() * 3.5,
        vx: -1.5 + Math.random() * 3,
        rot: Math.random() * Math.PI,
        vr: -0.1 + Math.random() * 0.2,
        color: colors[(Math.random() * colors.length) | 0],
      });
    }
    if (confettiRAF) cancelAnimationFrame(confettiRAF);
    const start = performance.now();
    function frame(now) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (now - start < 2600) {
        confettiRAF = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiRAF = null;
      }
    }
    confettiRAF = requestAnimationFrame(frame);
  }

  /* ---------- Render & Start ---------- */
  function renderAll() {
    renderHeader();
    renderProgress();
    renderTasks();
    renderTimer();
  }

  function init() {
    load();
    bindForm();
    bindTabs();
    bindTimer();
    renderAll();
    renderStats();
    window.addEventListener('resize', function () {
      if (state.view === 'stats') renderStats();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
