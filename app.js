/* app.js — interface et moteur. Aucune règle d'entraînement ici : tout vient de program.js. */
'use strict';
(() => {
  const P = window.PROGRAM;
  const KEY = 'kettlebell.v1';
  const view = document.getElementById('view');
  const timerEl = document.getElementById('timer');
  const overlayEl = document.getElementById('overlay');
  const toastEl = document.getElementById('toast');

  /* ---------- Utilitaires ---------- */
  const pad = n => String(n).padStart(2, '0');
  const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseIso(s); d.setDate(d.getDate() + n); return iso(d); };
  const diffDays = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 864e5);
  const clock = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const range = n => Array.from({ length: n }, (_, i) => i + 1);
  const fmtNum = n => Math.round(n).toLocaleString('fr-FR');
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
  const DAY_SHORT = { 0: 'D', 1: 'L', 2: 'M', 3: 'M', 4: 'J', 5: 'V', 6: 'S' };
  const weekStart = s => { const d = parseIso(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
  const longDate = s => { const d = parseIso(s); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
  const shortDate = s => { const d = parseIso(s); return `${d.getDate()}/${pad(d.getMonth() + 1)}`; };
  const ICON_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_INFO = '<svg class="ico-info" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6M12 7.5v.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const ICON_CHEV = '<svg class="ico-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  const EXD = window.EXERCISES || {};
  const fiche = id => { const f = EXD[id]; return f && f.sameAs ? EXD[f.sameAs] || null : f || null; };
  const FEEL = ['Épuisé', 'Dur', 'Correct', 'Bien', 'Excellent'];

  /* ---------- Mouvement (GSAP local, facultatif) ----------
   * Sans GSAP ou avec « Réduire les animations », l'état final s'applique directement.
   * Actions répétées : 400 ms maximum. */
  const G = window.gsap || null;
  const rmq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const canAnim = () => !!G && !rmq.matches;
  const motion = {
    setDone(row, h0, target) {
      if (!canAnim()) return;
      if (row && h0 && row.offsetHeight !== h0) {
        G.fromTo(row, { height: h0, overflow: 'hidden' }, { height: row.offsetHeight, duration: 0.26, ease: 'power3.out', clearProps: 'height,overflow' });
      }
      if (row) G.fromTo(row, { backgroundColor: 'rgba(214, 255, 61, 0.16)' }, { backgroundColor: 'rgba(214, 255, 61, 0)', duration: 0.4, ease: 'power1.out', clearProps: 'backgroundColor' });
      if (target) {
        G.fromTo(target, { scale: 0.8 }, { scale: 1, duration: 0.32, ease: 'back.out(2.6)', clearProps: 'transform' });
        const path = target.querySelector && target.querySelector('path');
        if (path && path.getTotalLength) {
          const L = path.getTotalLength();
          G.fromTo(path, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: 0.24, delay: 0.05, ease: 'power2.out', clearProps: 'strokeDasharray,strokeDashoffset' });
        }
      }
    },
    // Carte du mode focus : sortie vers la gauche, entrée par la droite (0,36 s au total).
    swap(el, fn) {
      if (!canAnim()) { fn(); return; }
      G.to(el, { opacity: 0, x: -24, duration: 0.14, ease: 'power1.in', onComplete: () => {
        fn(); G.fromTo(el, { opacity: 0, x: 24 }, { opacity: 1, x: 0, duration: 0.22, ease: 'power2.out', clearProps: 'opacity,transform' });
      } });
    },
    press(btn) { if (btn && canAnim()) G.fromTo(btn, { scale: 0.96 }, { scale: 1, duration: 0.2, ease: 'power2.out', clearProps: 'transform' }); },
    bump(el) { if (el && canAnim()) G.fromTo(el, { scale: 1.16 }, { scale: 1, duration: 0.18, ease: 'power2.out', clearProps: 'transform' }); },
    bar(fill, ratio) {
      if (!fill) return;
      if (canAnim()) G.to(fill, { scaleX: ratio, duration: 0.35, ease: 'power3.out' });
      else fill.style.transform = `scaleX(${ratio})`;
    },
    timerIn(el) {
      if (!canAnim()) return;
      const box = el.querySelector('.tf') || el;
      G.fromTo(box, { opacity: 0, y: el.classList.contains('mini') ? 24 : 0, scale: el.classList.contains('mini') ? 1 : 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.26, ease: 'power2.out', clearProps: 'all' });
    },
    timerOut(el, done) {
      if (!canAnim()) { done(); return; }
      G.to(el, { opacity: 0, duration: 0.2, ease: 'power1.in', onComplete: () => { G.set(el, { clearProps: 'opacity' }); done(); } });
    },
    sheetIn(sheet, scrim) {
      if (!canAnim()) return;
      G.fromTo(sheet, { yPercent: 100, y: 0 }, { yPercent: 0, duration: 0.4, ease: 'expo.out' });
      G.fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'power1.out' });
    },
    sheetOut(sheet, scrim, done) {
      if (!canAnim() || !sheet) { done(); return; }
      G.to(sheet, { yPercent: 100, duration: 0.24, ease: 'power2.in' });
      G.to(scrim, { opacity: 0, duration: 0.24, ease: 'power1.in', onComplete: done });
    },
    sheetDrag(sheet, px) { if (G) G.set(sheet, { y: px }); else sheet.style.transform = `translateY(${px}px)`; },
    sheetBack(sheet) { if (canAnim()) G.to(sheet, { y: 0, duration: 0.22, ease: 'power3.out' }); else if (G) G.set(sheet, { y: 0 }); else sheet.style.transform = ''; },
    tab(el, dir) { if (canAnim()) G.fromTo(el, { opacity: 0, x: dir * 14 }, { opacity: 1, x: 0, duration: 0.22, ease: 'power2.out', clearProps: 'transform,opacity' }); },
    countUps(root, dur = 0.7) {
      if (!canAnim()) return;
      root.querySelectorAll('[data-count]').forEach(el => {
        const to = +el.dataset.count || 0, o = { v: 0 };
        if (!to) return;
        G.to(o, { v: to, duration: dur, ease: 'power2.out', onUpdate: () => { el.textContent = fmtNum(o.v); } });
      });
    },
    stagger(els, delay = 0) { if (canAnim() && els.length) G.from(els, { opacity: 0, y: 14, duration: 0.32, stagger: 0.06, delay, ease: 'power2.out', clearProps: 'opacity,transform' }); },
    bars(svg) { if (canAnim() && svg) G.from(svg.querySelectorAll('.bar'), { scaleY: 0, transformOrigin: '50% 100%', duration: 0.4, stagger: 0.03, ease: 'power3.out', clearProps: 'transform' }); },
  };

  /* ---------- État ---------- */
  const DATA_VERSION = 2;
  function defaultState() {
    return {
      v: DATA_VERSION,
      settings: { kbWeight: P.defaults.kbWeight, days: [...P.defaults.days], weekOverride: null, sound: true },
      tracks: {}, sessions: [], tests: [], draft: null, proposals: [], unlocked: {}, dismissed: {},
    };
  }
  // Migrations : chaque version ajoute sans rien supprimer. Les sauvegardes importées passent aussi par ici.
  function migrate(s) {
    if (!s.v) s.v = 1;
    if (s.v < 2) {
      // v2 : chaque séance enregistrée garde son nombre d'éléments cochés / prévus (récap et historique).
      for (const r of s.sessions || []) if (!r.sets && Array.isArray(r.blocks)) r.sets = sessionProgress(r);
      s.v = 2;
    }
    return s;
  }
  function normalize(s) {
    const d = defaultState();
    if (!s || typeof s !== 'object') return d;
    const m = migrate(JSON.parse(JSON.stringify(s)));
    return { ...d, ...m, settings: { ...d.settings, ...(m.settings || {}) } };
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) return normalize(JSON.parse(raw)); } catch (e) { /* stockage indisponible */ }
    return defaultState();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Sauvegarde impossible. Exporte tes données dans Réglages.'); }
  }
  let S = load();
  const ui = { tab: 'today', letter: null, validating: false, v: null, summary: null, test: null, cal: null, day: null, confirm: null };
  let preview = null;

  /* ---------- Programme ---------- */
  const exOf = id => P.exercises[id] || { name: id, cue: '' };
  const sideName = side => side === 'G' ? ' gauche' : side === 'D' ? ' droit' : '';
  const trackName = id => { const t = P.tracks[id]; return exOf(t.ex).name + sideName(t.side); };
  function TS(id) {
    if (!S.tracks[id]) S.tracks[id] = { level: 0, streak: 0, fails: 0, painStreak: 0, since: iso(), capped: false };
    return S.tracks[id];
  }
  function rxLabel(rx) {
    if (!rx) return '';
    const side = rx.perSide ? ' / côté' : '';
    let s = '';
    if (rx.type === 'sets') s = `${rx.sets} x ${rx.reps}${side}`;
    else if (rx.type === 'time') s = `${rx.sets} x ${rx.secs} s${side}`;
    else if (rx.type === 'ladder') s = `${rx.ladders} x (${range(rx.top).join('-')})`;
    else if (rx.type === 'emom') s = `EMOM ${rx.minutes} min, ${rx.reps} reps`;
    return rx.note ? `${s} · ${rx.note}` : s;
  }
  const mainSessions = () => S.sessions.filter(s => s.letter !== 'R');
  const programWeek = () => S.settings.weekOverride || Math.floor(mainSessions().length / P.sessionsPerWeek) + 1;
  const phaseFor = w => P.phases.find(p => w >= p.from && (p.to == null || w <= p.to)) || P.phases[P.phases.length - 1];
  function nextLetter() {
    const last = mainSessions().slice(-1)[0];
    if (!last) return P.rotation[0];
    return P.rotation[(P.rotation.indexOf(last.letter) + 1) % P.rotation.length];
  }
  const isUnlocked = id => !!S.unlocked[id];
  function slotActive(sl, week) {
    if (sl.weeks && !sl.weeks.includes(week)) return false;
    if (sl.skipWeeks && sl.skipWeeks.includes(week)) return false;
    if (sl.requires && !isUnlocked(sl.requires)) return false;
    return true;
  }
  function makeSets(rx) {
    const n = rx.type === 'emom' ? rx.minutes : rx.type === 'ladder' ? rx.ladders : rx.sets;
    return Array.from({ length: n }, () => rx.type === 'ladder'
      ? { rungs: range(rx.top).map(t => ({ t, d: false })) }
      : { t: rx.type === 'time' ? rx.secs : rx.reps, v: rx.type === 'time' ? rx.secs : rx.reps, d: false });
  }
  function makeItem(slot, key) {
    let s = slot;
    if (s.replaceIf && isUnlocked(s.replaceIf.unlock)) s = { ...s, rx: undefined, ...s.replaceIf, replaceIf: null };
    if (s.test) { const t = P.tests[s.test]; return { key, kind: 'test', test: s.test, name: t.name, cue: t.desc, result: null }; }
    const track = s.track ? P.tracks[s.track] : null;
    const exId = s.ex || track.ex;
    const side = track ? track.side || null : null;
    const ex = exOf(exId);
    const base = { key, ex: exId, name: ex.name + sideName(side), cue: ex.cue, side };
    if (s.simple) return { ...base, kind: 'simple', label: s.simple, done: false };
    let rx = s.rx, level = null;
    if (track) { level = Math.min(TS(s.track).level, track.levels.length - 1); rx = track.levels[level]; }
    return { ...base, kind: rx.type, track: s.track || null, level, rx: clone(rx), sets: makeSets(rx), techOk: true };
  }
  function buildSession(letter, week) {
    const phase = phaseFor(week);
    const def = letter === 'R' ? P.recovery : phase.sessions[letter];
    const src = { warmup: letter === 'R' ? P.recovery.warmup : phase.warmup, technique: def.technique, main: def.main, cooldown: def.cooldown };
    return {
      letter, week, phase: phase.id, focus: def.focus, startedAt: null,
      title: letter === 'R' ? P.recovery.title : `Séance ${letter}`,
      blocks: P.blocks.map(b => ({ id: b.id, items: (src[b.id] || []).filter(sl => slotActive(sl, week)).map((sl, i) => makeItem(sl, `${b.id}-${i}`)) })),
    };
  }
  const allItems = sess => sess.blocks.flatMap(b => b.items);
  function itemTouched(it) {
    if (it.kind === 'simple') return it.done;
    if (it.kind === 'test') return !!it.result;
    if (it.kind === 'ladder') return it.sets.some(s => s.rungs.some(r => r.d));
    return it.sets.some(s => s.d);
  }
  function itemComplete(it) {
    if (it.kind === 'simple') return it.done;
    if (it.kind === 'test') return !!it.result;
    if (it.kind === 'ladder') return it.sets.every(s => s.rungs.every(r => r.d));
    return it.sets.every(s => s.d && s.v >= s.t);
  }
  function itemReps(it) {
    if (it.kind === 'ladder') return it.sets.reduce((a, s) => a + s.rungs.filter(r => r.d).reduce((b, r) => b + r.t, 0), 0);
    if (it.kind === 'sets' || it.kind === 'emom') return it.sets.filter(s => s.d).reduce((a, s) => a + s.v, 0) * (it.rx.perSide ? 2 : 1);
    return 0;
  }
  const sessionVolume = (sess, w) => allItems(sess).reduce((a, it) => a + (it.ex && exOf(it.ex).loaded ? itemReps(it) * w : 0), 0);
  function sessionGetups(sess) {
    const g = { G: 0, D: 0 };
    for (const it of allItems(sess)) {
      if (it.ex !== P.getupCounter.ex || !it.sets) continue;
      for (const s of it.sets) if (s.d) { g.G += s.v; g.D += s.v; }
    }
    return g;
  }
  function getupTotals() {
    const t = { G: 0, D: 0 };
    for (const r of [...S.sessions, ...S.tests]) { t.G += r.getups?.G || 0; t.D += r.getups?.D || 0; }
    return t;
  }
  function painZonesFor(it) {
    const z = new Set();
    for (const p of exOf(it.ex).pain || []) {
      if (p === 'poignet') { if (it.side) z.add(it.side === 'G' ? 'poignetG' : 'poignetD'); else { z.add('poignetG'); z.add('poignetD'); } }
      else z.add(p);
    }
    return [...z];
  }

  /* ---------- Progression ---------- */
  function applyProgression(sess, pain, date) {
    const R = P.rules, out = [];
    for (const it of allItems(sess)) {
      if (!it.track || !itemTouched(it)) continue;
      const tr = P.tracks[it.track], ts = TS(it.track), name = trackName(it.track);
      const hurt = painZonesFor(it).some(z => pain[z]);
      const ok = itemComplete(it) && it.techOk && !hurt;
      if (ok) {
        ts.streak++; ts.painStreak = 0;
        if (ts.streak >= R.successesToProgress) {
          ts.streak = 0;
          if (ts.level < tr.levels.length - 1) {
            ts.level++; ts.fails = 0; ts.since = date;
            out.push({ kind: 'up', name, text: `Niveau suivant : ${rxLabel(tr.levels[ts.level])}` });
          } else if (!ts.capped) {
            ts.capped = true;
            out.push({ kind: 'cap', name, text: 'Dernier niveau validé : plafonné à ce poids.' });
          } else out.push({ kind: 'ok', name, text: 'Toujours au plafond.' });
        } else out.push({ kind: 'ok', name, text: `Réussi (${ts.streak}/${R.successesToProgress}). Encore une réussite pour monter.` });
      } else {
        ts.streak = 0; ts.fails++; ts.painStreak = hurt ? ts.painStreak + 1 : 0;
        let reason = null;
        if (ts.painStreak >= R.painStreakBeforeDeload) reason = 'gêne signalée 2 séances de suite';
        else if (diffDays(ts.since, date) >= R.stallDaysBeforeDeload && ts.fails >= R.minFailsBeforeDeload) reason = 'bloqué depuis 2 semaines';
        if (reason && ts.level > 0 && !S.proposals.some(p => p.track === it.track)) S.proposals.push({ track: it.track, reason });
        out.push({ kind: 'hold', name, text: hurt ? 'Gêne signalée : niveau gelé.' : !it.techOk ? 'Technique à revoir : même niveau.' : 'Séries incomplètes : même niveau.' });
      }
    }
    return out;
  }
  function evaluateUnlocks() {
    const newly = [];
    for (const [id, u] of Object.entries(P.unlocks)) {
      if (S.unlocked[id]) continue;
      let ok = false;
      if (u.type === 'getupCumul') { const c = getupTotals(); ok = c.G >= u.perSide && c.D >= u.perSide; }
      else if (u.type === 'trackLevel') {
        const recent = mainSessions().slice(-u.noPainSessions);
        ok = TS(u.track).level >= u.minLevel && recent.length >= u.noPainSessions && recent.every(s => !s.pain?.[u.noPainZone]);
      }
      if (ok) { S.unlocked[id] = iso(); newly.push(u.label); }
    }
    return newly;
  }
  const buySignals = () => P.buySignals.filter(b => b.tracks.every(t => S.tracks[t]?.capped));
  const nextWeight = () => S.settings.kbWeight + P.defaults.weightStep;

  /* ---------- Son, vibration, écran allumé ---------- */
  let actx = null;
  function unlockAudio() {
    try {
      if (!actx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
        actx = new C();
        const src = actx.createBufferSource(); src.buffer = actx.createBuffer(1, 1, 22050); src.connect(actx.destination); src.start(0);
      }
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { /* audio indisponible */ }
  }
  function tone(freq, dur, at = 0, vol = 0.3) {
    if (!actx || !S.settings.sound) return;
    try {
      const t = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain();
      o.type = 'triangle'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
    } catch (e) { /* ignore */ }
  }
  const vibrate = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* iOS : non supporté */ } };
  function flash() { document.body.classList.remove('flash'); void document.body.offsetWidth; document.body.classList.add('flash'); }
  function signal(kind) {
    if (kind === 'end') { tone(880, 0.18); tone(880, 0.18, 0.25); tone(1320, 0.4, 0.5); vibrate([250, 120, 250, 120, 400]); flash(); }
    else if (kind === 'phase') { tone(1046, 0.25); vibrate(200); flash(); }
    else if (kind === 'tick') tone(660, 0.07, 0, 0.18);
  }
  let wakeLock = null;
  async function keepAwake(on) {
    try {
      if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
      if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (e) { /* non supporté */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.draft?.startedAt) keepAwake(true); });

  /* ---------- Minuteur (repos, effort, EMOM) ----------
   * Plein écran par défaut, avec un anneau qui se vide ; « Réduire » le ramène en barre. */
  const timer = { phases: [], idx: 0, endAt: 0, iv: null, onPhaseEnd: null, onDone: null, lastTick: null, mini: false };
  function startTimer(phases, opts = {}) {
    clearInterval(timer.iv);
    Object.assign(timer, { phases: phases.map(p => ({ ...p, total: p.secs })), idx: 0, onPhaseEnd: opts.onPhaseEnd || null, onDone: opts.onDone || null, lastTick: null, workSet: null });
    timer.endAt = Date.now() + phases[0].secs * 1000;
    timer.iv = setInterval(tickTimer, 200);
    renderTimer();
  }
  const startRest = secs => startTimer([{ label: 'Repos', secs, kind: 'rest' }]);
  function stopTimer() {
    clearInterval(timer.iv); timer.iv = null; timer.phases = [];
    renderTimer();
  }
  function tickTimer() {
    const p = timer.phases[timer.idx]; if (!p) return;
    const left = (timer.endAt - Date.now()) / 1000;
    const sec = Math.ceil(left);
    if (sec <= 3 && sec > 0 && timer.lastTick !== sec) { timer.lastTick = sec; signal('tick'); }
    if (left <= 0) {
      const i = timer.idx;
      if (timer.onPhaseEnd) timer.onPhaseEnd(i, p);
      timer.idx++;
      if (timer.idx >= timer.phases.length) { signal('end'); const cb = timer.onDone; stopTimer(); if (cb) cb(); return; }
      timer.endAt += timer.phases[timer.idx].secs * 1000; timer.lastTick = null;
      signal('phase'); renderTimer(); return;
    }
    updateTimerDisplay(left);
  }
  function updateTimerDisplay(left) {
    const p = timer.phases[timer.idx]; if (!p) return;
    if (left == null) left = (timer.endAt - Date.now()) / 1000;
    const el = document.getElementById('tval'); if (el) el.textContent = clock(left);
    const ring = document.getElementById('ringFg');
    if (ring) ring.style.strokeDashoffset = String(Math.round(1000 * (1 - Math.max(0, Math.min(1, left / p.total)))));
  }
  function renderTimer() {
    const p = timer.phases[timer.idx];
    if (!timer.iv || !p) {
      document.body.classList.remove('has-timer', 'timer-full');
      if (!timerEl.hidden) motion.timerOut(timerEl, () => { if (!timer.iv) { timerEl.hidden = true; timerEl.innerHTML = ''; } });
      return;
    }
    const appearing = timerEl.hidden;
    timerEl.hidden = false;
    timerEl.className = `timer ${p.kind}${timer.mini ? ' mini' : ''}`;
    document.body.classList.toggle('has-timer', timer.mini);
    document.body.classList.toggle('timer-full', !timer.mini);
    const btns = p.kind === 'rest'
      ? '<button class="tb" data-act="t-add">+15 s</button><button class="tb pri" data-act="t-stop">Passer</button>'
      : p.kind === 'work' ? '<button class="tb" data-act="t-stop">Annuler</button><button class="tb pri" data-act="t-finish">Fini</button>'
      : '<button class="tb pri" data-act="t-stop">Arrêter</button>';
    const sub = p.kind === 'rest' ? (nextUp() ? `Ensuite : ${nextUp()}` : '') : (p.sub || '');
    if (timer.mini) {
      timerEl.innerHTML = `<button class="tm-open" data-act="t-full" aria-label="Agrandir le minuteur"><span class="tlabel">${esc(p.label)}</span><span class="tval num" id="tval"></span></button><div class="tbtns">${btns}</div>`;
    } else {
      timerEl.innerHTML = `<div class="tf" role="dialog" aria-label="Minuteur : ${esc(p.label)}">
        <p class="tf-label">${esc(p.label)}</p>
        <div class="ring"><svg viewBox="0 0 240 240" aria-hidden="true"><circle class="rb" cx="120" cy="120" r="108"/><circle class="rf" id="ringFg" cx="120" cy="120" r="108" pathLength="1000" transform="rotate(-90 120 120)"/></svg><div class="tf-val num" id="tval"></div></div>
        <p class="tf-sub">${esc(sub)}</p>
        <div class="tf-btns">${btns}</div>
        <button class="tf-min" data-act="t-mini">Réduire</button></div>`;
    }
    updateTimerDisplay();
    if (appearing) motion.timerIn(timerEl);
  }

  /* ---------- Toast et double tap ---------- */
  let toastT = null;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => { toastEl.classList.remove('show'); setTimeout(() => { if (!toastEl.classList.contains('show')) toastEl.textContent = ''; }, 300); }, 3200);
  }
  function confirmTap(b, id, label, fn) {
    if (ui.confirm === id) { ui.confirm = null; clearTimeout(ui.confirmT); fn(); return; }
    ui.confirm = id; const old = b.textContent; b.textContent = label; b.classList.add('danger');
    clearTimeout(ui.confirmT);
    ui.confirmT = setTimeout(() => { ui.confirm = null; b.textContent = old; b.classList.remove('danger'); }, 4000);
  }

  /* ---------- Rendu : Aujourd'hui ----------
   * Deux états. AVANT : le plan de la séance et un bouton Commencer.
   * PENDANT (mode focus) : une seule chose à faire à l'écran, l'unité en cours. */
  const started = () => !!(S.draft && S.draft.startedAt);
  function currentSession() {
    if (S.draft) return S.draft;
    preview = buildSession(ui.letter || nextLetter(), programWeek());
    return preview;
  }
  const isSkipped = it => !!(S.draft && (S.draft.skipped || []).includes(it.key));
  const rxShort = rx => rxLabel({ ...rx, note: undefined });
  const itemDose = it => it.kind === 'simple' ? it.label : it.kind === 'test' ? 'test chronométré' : rxShort(it.rx);
  // Durée estimée : tempo par rep (program.js peut le préciser avec repSecs), effort et repos.
  function estimateMin(sess) {
    let t = 0;
    for (const it of allItems(sess)) {
      const rx = it.rx || {}, side = rx.perSide ? 2 : 1, rest = rx.rest || 0, rs = exOf(it.ex).repSecs || 3.5;
      if (it.kind === 'simple') t += 45;
      else if (it.kind === 'test') t += (P.tests[it.test].parts || []).reduce((a, p) => a + p.target, 0) || 240;
      else if (it.kind === 'emom') t += rx.minutes * 60;
      else if (it.kind === 'ladder') t += it.sets.length * (rx.top * (rx.top + 1) / 2 * 5 + rest);
      else if (it.kind === 'time') t += it.sets.length * (rx.secs * side + 10 + rest);
      else t += it.sets.length * (rx.reps * side * rs + 10 + rest);
    }
    return Math.max(5, Math.round(t / 300) * 5);
  }
  function itemUnits(it) {
    if (it.kind === 'simple') return [!!it.done];
    if (it.kind === 'test') return [!!it.result];
    if (it.kind === 'ladder') return it.sets.map(s => s.rungs.every(r => r.d));
    return it.sets.map(s => !!s.d);
  }
  function sessionProgress(sess) {
    let done = 0, total = 0;
    for (const it of sess.blocks.flatMap(b => b.items)) for (const u of itemUnits(it)) { total++; if (u) done++; }
    return { done, total };
  }
  // Avancement pendant la séance : les exercices passés sortent du total.
  function liveProgress(sess) {
    let done = 0, total = 0;
    for (const it of allItems(sess)) {
      if (isSkipped(it)) continue;
      if (it.kind === 'ladder') { for (const s of it.sets) for (const r of s.rungs) { total++; if (r.d) done++; } continue; }
      for (const u of itemUnits(it)) { total++; if (u) done++; }
    }
    return { done, total };
  }
  function ladderMate(items, n) {
    const a = items[n], b = items[n + 1];
    return b && b.kind === 'ladder' && a.kind === 'ladder' && b.ex === a.ex && a.side && b.side && a.side !== b.side ? b : null;
  }
  // L'unité en cours : la carte d'échauffement, puis chaque série dans l'ordre.
  // Press gauche / droit en échelle : alternés barreau par barreau (le bras qui travaille repose l'autre).
  function focusUnit(sess) {
    if (!sess || sess.ended) return null;
    const warm = sess.blocks.find(b => b.id === 'warmup');
    if (warm && warm.items.length && !sess.warmupDone && warm.items.some(it => !it.done)) return { warmup: true, items: warm.items };
    const items = sess.blocks.filter(b => b.id !== 'warmup').flatMap(b => b.items).filter(it => !isSkipped(it));
    for (let n = 0; n < items.length; n++) {
      const it = items[n];
      if (it.kind === 'simple') { if (!it.done) return { it }; continue; }
      if (it.kind === 'test') { if (!it.result) return { it }; continue; }
      if (it.kind === 'emom') { if (it.sets.some(s => !s.d)) return { it }; continue; }
      if (it.kind === 'ladder') {
        const mate = ladderMate(items, n), pair = mate ? [it, mate] : [it];
        const L = Math.max(...pair.map(x => x.sets.length));
        for (let i = 0; i < L; i++) {
          const top = Math.max(...pair.map(x => (x.sets[i] ? x.sets[i].rungs.length : 0)));
          for (let j = 0; j < top; j++) for (const x of pair) {
            const r = x.sets[i] && x.sets[i].rungs[j];
            if (r && !r.d) return { it: x, i, j, mate: x === it ? mate : it };
          }
        }
        if (mate) n++;
        continue;
      }
      const i = it.sets.findIndex(s => !s.d);
      if (i >= 0) return { it, i };
    }
    return null;
  }
  function unitLabel(u) {
    if (!u) return '';
    if (u.warmup) return 'Échauffement';
    const it = u.it;
    if (it.kind === 'ladder') { const t = it.sets[u.i].rungs[u.j].t; return `${it.name}, ${t} rep${t > 1 ? 's' : ''}`; }
    if ((it.kind === 'sets' || it.kind === 'time') && it.sets.length > 1) return `${it.name}, série ${u.i + 1}`;
    return it.name;
  }
  const nextUp = () => (S.draft ? unitLabel(focusUnit(S.draft)) : '');
  function notesHtml(sess) {
    const last = mainSessions().slice(-1)[0];
    if (last && last.date === addDays(iso(), -1) && sess.letter !== 'R') return '<p class="note">Entraîné hier : si le dos tire, choisis Récup.</p>';
    return '';
  }
  function proposalsHtml() {
    return S.proposals.map((p, i) => {
      const tr = P.tracks[p.track]; if (!tr) return '';
      const ts = TS(p.track), to = Math.max(0, ts.level - 1);
      return `<div class="notice warn"><div class="eyebrow">Proposition</div><p><strong>${esc(trackName(p.track))}</strong> : ${esc(p.reason)}. Redescendre de ${esc(rxLabel(tr.levels[ts.level]))} à ${esc(rxLabel(tr.levels[to]))} ?</p><div class="row2"><button class="btn pri" data-act="prop-yes" data-i="${i}">Redescendre</button><button class="btn" data-act="prop-no" data-i="${i}">Garder</button></div></div>`;
    }).join('');
  }
  function buyHtml() {
    const w = S.settings.kbWeight;
    return buySignals().filter(b => !S.dismissed[`${b.id}@${w}`]).map(b => `<div class="notice buy"><div class="eyebrow">Palier suivant : ${nextWeight()} kg</div><p>${esc(b.text)}</p><button class="btn" data-act="buy-ok" data-v="${b.id}@${w}">Compris</button></div>`).join('');
  }
  function renderToday() {
    if (ui.summary) return renderSummary();
    const sess = currentSession();
    return started() ? renderFocus(sess) : renderPre(sess);
  }
  function renderPre(sess) {
    const next = nextLetter();
    const chips = [...P.rotation, 'R'].map(L => `<button class="seg-b${L === sess.letter ? ' on' : ''}" data-act="pick" data-v="${L}" aria-pressed="${L === sess.letter}">${L === 'R' ? 'Récup' : L}${L === next ? `<i aria-hidden="true"></i><span class="sr">, prévue</span>` : ""}</button>`).join('');
    const warm = sess.blocks.find(b => b.id === 'warmup');
    const rows = [];
    if (warm && warm.items.length) rows.push(`<li><span>Échauffement</span><span class="num">${warm.items.length} mouvements</span></li>`);
    for (const b of sess.blocks) if (b.id !== 'warmup') for (const it of b.items) rows.push(`<li><span>${esc(it.name)}</span><span class="num">${esc(itemDose(it))}</span></li>`);
    return `<header class="top"><div class="eyebrow">Aujourd'hui · ${longDate(iso())}</div><h1>${esc(sess.title)}</h1><div class="meta">Environ ${estimateMin(sess)} min · semaine ${sess.week}</div></header>
      ${proposalsHtml()}${buyHtml()}
      <div class="seg" role="group" aria-label="Choisir la séance">${chips}</div>
      <ul class="plan">${rows.join('')}</ul>
      ${notesHtml(sess)}
      <div class="cta"><button class="btn pri wide xl" data-act="start">Commencer</button></div>`;
  }
  const thumbOf = id => { const f = fiche(id); return f && f.images && f.images[0]; };
  function focusHead(it, sub) {
    const src = it.ex && thumbOf(it.ex);
    const thumb = it.ex ? `<button class="thumb" data-act="ex-open" data-ex="${it.ex}" aria-label="Voir la fiche : ${esc(it.name)}">${src ? `<img src="${esc(src)}" alt="" width="96" height="96" decoding="async">` : ICON_INFO}</button>` : '';
    return `<div class="fhead">${thumb}<div class="fht"><h1 class="fname">${esc(it.name)}</h1><p class="fsub">${sub}</p></div></div>`;
  }
  function focusCard(u) {
    if (u.warmup) {
      return `<h1 class="fname">Échauffement</h1>
        <ul class="wl">${u.items.map(it => `<li><button class="wrow${it.done ? ' on' : ''}" id="w-${it.key}" data-act="wtoggle" data-k="${it.key}" aria-pressed="${!!it.done}"><span class="wn">${esc(it.name)}</span><span class="wd">${esc(it.label)}</span><span class="wc">${ICON_CHECK}</span></button></li>`).join('')}</ul>
        <div class="fact"><button class="btn pri wide xl" data-act="warm-done">Échauffement fait</button></div>`;
    }
    const it = u.it, rx = it.rx || {}, side = rx.perSide ? ' par côté' : '';
    if (it.kind === 'test') {
      return `<div class="fhead"><div class="fht"><h1 class="fname">${esc(it.name)}</h1><p class="fsub">Test chronométré</p></div></div>
        <div class="fact"><button class="btn pri wide xl" data-act="test-open" data-id="${it.test}" data-k="${it.key}">Lancer le test</button></div>`;
    }
    if (it.kind === 'simple') {
      return `${focusHead(it, esc(it.label))}<div class="fact"><button class="btn pri wide xl" data-act="fvalid">Fait</button></div>`;
    }
    if (it.kind === 'emom') {
      return `${focusHead(it, `EMOM ${rx.minutes} min`)}
        <div class="fbig"><output class="fnum num" id="fnum">${rx.reps}</output></div><p class="funit">reps au début de chaque minute</p>
        <div class="fact"><button class="btn pri wide xl" data-act="fvalid">Lancer l’EMOM</button></div>`;
    }
    if (it.kind === 'ladder') {
      const lad = it.sets[u.i], r = lad.rungs[u.j];
      const dots = lad.rungs.map((x, j) => `<span class="ld${x.d ? ' on' : ''}${j === u.j ? ' cur' : ''}">${x.t}</span>`).join('');
      return `${focusHead(it, `Échelle ${u.i + 1}/${it.sets.length}`)}
        <div class="fbig"><output class="fnum num" id="fnum">${r.t}</output></div><p class="funit">rep${r.t > 1 ? 's' : ''}</p>
        <div class="ldots" aria-label="Barreaux de l’échelle">${dots}</div>
        <div class="fact"><button class="btn pri wide xl" data-act="fvalid">Valider</button></div>`;
    }
    const s = it.sets[u.i], time = it.kind === 'time';
    return `${focusHead(it, `Série ${u.i + 1}/${it.sets.length}`)}
      <div class="fbig"><button class="fstep" data-act="finc" data-d="-1" aria-label="Moins">−</button><output class="fnum num${s.v < s.t ? ' low' : ''}" id="fnum">${s.v}</output><button class="fstep" data-act="finc" data-d="1" aria-label="Plus">+</button></div>
      <p class="funit">${time ? 'secondes' : 'reps'}${side}</p>
      <div class="fact"><button class="btn pri wide xl" data-act="fvalid">${time ? 'Lancer' : 'Valider'}</button></div>`;
  }
  function renderFocus(sess) {
    const u = focusUnit(sess);
    if (!u) return renderEnd(sess);
    const { done, total } = liveProgress(sess);
    return `<div class="fbar" id="fbar">
        <div class="fprog" id="prog" role="progressbar" aria-label="Avancement de la séance" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i id="progFill" style="transform:scaleX(${total ? done / total : 0})"></i></div>
        <div class="ftop"><button class="flink" data-act="quit">Quitter</button><span class="ftime num" id="elapsed">${clock((Date.now() - sess.startedAt) / 1000)}</span><button class="flink" id="btnSkip" data-act="skip"${u.warmup ? ' hidden' : ''}>Passer</button></div>
      </div>
      <div class="fcard" id="fcard">${focusCard(u)}</div>
      ${ui.quit ? quitHtml() : ''}`;
  }
  function quitHtml() {
    return `<div class="qscrim" data-act="quit-close"></div><div class="qpanel" role="dialog" aria-modal="true" aria-label="Quitter la séance">
      <button class="btn wide big" data-act="quit-close">Reprendre</button>
      <button class="btn wide big" data-act="finish-now">Terminer maintenant</button>
      <button class="btn ghost wide big" data-act="abandon">Abandonner la séance</button></div>`;
  }
  // Fin : seulement ce qui sert à la progression (ressenti, gêne, technique). Durée et note repliées.
  function ensureV() {
    if (!ui.v) ui.v = { minutes: Math.max(1, Math.round((Date.now() - (S.draft.startedAt || Date.now())) / 60000)), feel: null, pain: {}, note: '' };
    return ui.v;
  }
  function renderEnd(d) {
    const v = ensureV();
    const tracked = allItems(d).filter(it => it.track && itemTouched(it));
    const { done, total } = sessionProgress(d);
    const left = focusUnit({ ...d, ended: false });
    return `<header class="top"><h1>Séance terminée</h1><div class="meta">${v.minutes} min · ${done}/${total} cochées</div></header>
      <div class="field"><label>Ressenti</label><div class="feel">${FEEL.map((f, i) => `<button class="${v.feel === i + 1 ? 'on' : ''}" data-act="v-feel" data-v="${i + 1}" aria-pressed="${v.feel === i + 1}"><span class="num">${i + 1}</span><small>${f}</small></button>`).join('')}</div></div>
      <div class="field"><label>Gêne</label><div class="toggles">${P.painZones.map(z => `<button class="tog${v.pain[z.id] ? ' on bad' : ''}" data-act="v-pain" data-v="${z.id}" aria-pressed="${!!v.pain[z.id]}">${esc(z.label)}</button>`).join('')}</div></div>
      ${tracked.length ? `<div class="field"><label>Technique propre</label>${tracked.map(it => `<div class="techrow"><span>${esc(it.name)}</span><button class="tog${it.techOk ? ' on' : ' bad on'}" data-act="v-tech" data-k="${it.key}" aria-label="Technique propre : ${esc(it.name)}" aria-pressed="${it.techOk}">${it.techOk ? 'Oui' : 'Non'}</button></div>`).join('')}</div>` : ''}
      <details class="more"><summary>Durée et note</summary>
        <div class="field"><label>Durée</label><div class="step big"><button data-act="v-min" data-d="-1" aria-label="Moins">−</button><span class="val num">${v.minutes}<small>min</small></span><button data-act="v-min" data-d="1" aria-label="Plus">+</button></div></div>
        <div class="field"><label for="note">Note</label><textarea id="note" rows="3" placeholder="Sensations, douleur...">${esc(v.note)}</textarea></div>
      </details>
      ${left ? '<button class="flink center-link" data-act="resume">Reprendre la séance</button>' : ''}
      <div class="cta"><button class="btn pri wide xl" data-act="save-session">Enregistrer</button></div>`;
  }
  // Mises à jour ciblées du mode focus : la carte et la barre, rien d'autre.
  function patchFocus(animate = true) {
    const sess = S.draft; if (!sess) { render(); return; }
    const u = focusUnit(sess);
    const card = document.getElementById('fcard');
    if (!u || !card) { render(); return; }
    const { done, total } = liveProgress(sess);
    const bar = document.getElementById('prog');
    if (bar) { bar.setAttribute('aria-valuemax', total); bar.setAttribute('aria-valuenow', done); }
    motion.bar(document.getElementById('progFill'), total ? done / total : 0);
    const sk = document.getElementById('btnSkip'); if (sk) sk.hidden = !!u.warmup;
    const html = focusCard(u);
    if (animate) motion.swap(card, () => { card.innerHTML = html; }); else card.innerHTML = html;
  }

  function renderSummary() {
    const { record, changes, unlocked, buys } = ui.summary;
    const tag = { up: 'Monte', cap: 'Plafond', ok: 'Réussi', hold: 'Maintenu' };
    const order = { up: 0, cap: 1, ok: 2, hold: 3 };
    const sorted = changes.slice().sort((x, y) => order[x.kind] - order[y.kind]);
    const sets = record.sets || sessionProgress(record);
    const min = Math.max(1, Math.round(record.durationSec / 60));
    const ups = changes.filter(c => c.kind === 'up' || c.kind === 'cap').length;
    return `<header class="top"><div class="eyebrow">Séance enregistrée</div><h1>${esc(record.letter === 'R' ? 'Récup' : `Séance ${record.letter}`)}</h1><div class="meta">${esc(longDate(record.date))}${ups ? ` · ${ups} progression${ups > 1 ? 's' : ''}` : ''}</div></header>
      <div class="recap">
        <div class="rc"><b class="num"><span data-count="${min}">${min}</span></b><span>minute${min > 1 ? 's' : ''}</span></div>
        <div class="rc"><b class="num"><span data-count="${sets.done}">${sets.done}</span><small>/${sets.total}</small></b><span>cochées</span></div>
        <div class="rc"><b class="num"><span data-count="${Math.round(record.volume)}">${fmtNum(record.volume)}</span><small> kg</small></b><span>soulevés</span></div>
        <div class="rc"><b class="num"><span data-count="${record.getups.G}">${record.getups.G}</span></b><span>get-ups / côté</span></div>
      </div>
      ${unlocked.map(u => `<div class="notice buy rv"><div class="eyebrow">Débloqué</div><p>${esc(u)}</p></div>`).join('')}
      ${buys.map(b => `<div class="notice buy rv"><div class="eyebrow">Palier suivant : ${nextWeight()} kg</div><p>${esc(b.text)}</p></div>`).join('')}
      ${sorted.length ? `<section class="block"><h2>Progression</h2>${sorted.map(c => `<div class="chg ${c.kind} rv"><span class="tag">${tag[c.kind]}</span><div><strong>${esc(c.name)}</strong><p>${esc(c.text)}</p></div></div>`).join('')}</section>` : '<p class="note rv">Séance sans progression : récupération ou exercices fixes.</p>'}
      ${S.proposals.length ? proposalsHtml() : ''}
      <div class="actions"><button class="btn pri wide big" data-act="summary-close">Terminé</button></div>`;
  }
  function animateSummary() {
    motion.countUps(view);
    motion.stagger(view.querySelectorAll('.recap .rc'), 0.05);
    motion.stagger(view.querySelectorAll('.rv'), 0.3);
  }

  /* ---------- Rendu : Historique ---------- */
  function weekCounts() { const m = {}; for (const s of mainSessions()) { const k = weekStart(s.date); m[k] = (m[k] || 0) + 1; } return m; }
  function weekStreak() {
    const m = weekCounts(); let k = weekStart(iso()); let n = 0;
    if ((m[k] || 0) < P.sessionsPerWeek) k = addDays(k, -7);
    while ((m[k] || 0) >= P.sessionsPerWeek) { n++; k = addDays(k, -7); }
    return n;
  }
  function lineChart({ labels, series, target, fmt = v => String(v) }) {
    const W = 320, H = 160, Lm = 44, Rm = 10, Tm = 14, Bm = 24;
    const vals = series.flatMap(s => s.vals).filter(v => v != null);
    if (!vals.length) return '';
    const dataMax = Math.max(...vals);
    const max = Math.max(dataMax, target || 0) * 1.15 || 1;
    const n = labels.length;
    const x = i => n === 1 ? (Lm + W - Rm) / 2 : Lm + i * (W - Lm - Rm) / (n - 1);
    const y = v => Tm + (H - Tm - Bm) * (1 - v / max);
    let g = `<line class="ax" x1="${Lm}" y1="${H - Bm}" x2="${W - Rm}" y2="${H - Bm}"/>`;
    g += `<text class="tk" x="${Lm - 6}" y="${y(dataMax) + 4}" text-anchor="end">${fmt(dataMax)}</text><text class="tk" x="${Lm - 6}" y="${H - Bm + 4}" text-anchor="end">0</text>`;
    if (target) g += `<line class="tg" x1="${Lm}" x2="${W - Rm}" y1="${y(target)}" y2="${y(target)}"/><text class="tk tgt" x="${W - Rm}" y="${y(target) - 6}" text-anchor="end">objectif ${fmt(target)}</text>`;
    for (const s of series) {
      const pts = s.vals.map((v, i) => v == null ? null : [x(i).toFixed(1), y(v).toFixed(1)]).filter(Boolean);
      if (pts.length > 1) g += `<polyline class="ln ${s.cls || ''}" points="${pts.map(p => p.join(',')).join(' ')}"/>`;
      g += pts.map(p => `<circle class="dt ${s.cls || ''}" cx="${p[0]}" cy="${p[1]}" r="4"/>`).join('');
    }
    g += `<text class="tk" x="${x(0)}" y="${H - 6}" text-anchor="${n === 1 ? 'middle' : 'start'}">${labels[0]}</text>`;
    if (n > 1) g += `<text class="tk" x="${x(n - 1)}" y="${H - 6}" text-anchor="end">${labels[n - 1]}</text>`;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
  }
  function barChart(labels, vals) {
    const W = 320, H = 160, Tm = 18, Bm = 24, n = vals.length, gap = 8;
    const max = Math.max(...vals, 1), bw = (W - gap * (n - 1)) / n;
    let g = `<line class="ax" x1="0" y1="${H - Bm}" x2="${W}" y2="${H - Bm}"/>`;
    vals.forEach((v, i) => {
      const h = (H - Tm - Bm) * v / max, x = i * (bw + gap);
      if (v > 0) g += `<rect class="bar${i === n - 1 ? ' cur' : ''}" x="${x.toFixed(1)}" y="${(H - Bm - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3"/><text class="tk" x="${(x + bw / 2).toFixed(1)}" y="${(H - Bm - h - 5).toFixed(1)}" text-anchor="middle">${v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + 'k' : Math.round(v)}</text>`;
      g += `<text class="tk" x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${labels[i]}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
  }
  function doneText(it) {
    if (it.kind === 'simple') return it.done ? 'fait' : 'non fait';
    if (it.kind === 'test') return it.result || 'non fait';
    if (it.kind === 'ladder') return `${it.sets.filter(s => s.rungs.every(r => r.d)).length} / ${it.sets.length} échelles`;
    if (it.kind === 'emom') return `${it.sets.filter(s => s.d).length} / ${it.sets.length} min`;
    const d = it.sets.filter(s => s.d);
    return d.length ? d.map(s => s.v + (it.kind === 'time' ? ' s' : '')).join(' · ') : 'non fait';
  }
  function sessionCard(r, open) {
    const items = allItems(r).filter(it => it.kind !== 'simple');
    const pains = P.painZones.filter(z => r.pain?.[z.id]).map(z => z.label);
    return `<details class="sess"${open ? ' open' : ''}><summary><span class="sl">${r.letter === 'R' ? 'R' : esc(r.letter)}</span><div><div>${esc(longDate(r.date))}</div><small>${Math.round(r.durationSec / 60)} min · ressenti ${r.feel}/5 · ${fmtNum(r.volume)} kg</small></div></summary>
      <div class="sd">${items.map(it => `<div class="sdl"><span>${esc(it.name)}</span><span>${esc(it.rx ? rxLabel(it.rx) : '')}<br><b>${esc(doneText(it))}</b></span></div>`).join('')}
      ${pains.length ? `<p class="small bad">Gêne : ${esc(pains.join(', '))}</p>` : ''}${r.note ? `<p class="small">${esc(r.note)}</p>` : ''}
      <button class="btn ghost" data-act="sess-del" data-v="${r.id}">Supprimer</button></div></details>`;
  }
  function testCharts() {
    let out = '';
    for (const [id, t] of Object.entries(P.tests)) {
      const recs = S.tests.filter(r => r.testId === id);
      if (!recs.length) continue;
      const labels = recs.map(r => shortDate(r.date));
      if (t.kind === 'chrono') {
        t.parts.forEach((p, i) => {
          out += `<div class="cbox"><h3>${esc(t.name)}${t.parts.length > 1 ? ` · ${esc(p.label)}` : ''}</h3>${lineChart({ labels, series: [{ vals: recs.map(r => r.parts[i] ?? null) }], target: p.target, fmt: clock })}</div>`;
        });
      } else {
        out += `<div class="cbox"><h3>${esc(t.name)} <span class="lg"><i class="sw a"></i>gauche <i class="sw b"></i>droit</span></h3>${lineChart({ labels, series: [{ vals: recs.map(r => r.reps.G) }, { vals: recs.map(r => r.reps.D), cls: 'b' }] })}</div>`;
      }
    }
    return out;
  }
  function renderHistory() {
    const tot = getupTotals(), tgt = P.getupCounter.target;
    const wk = weekCounts()[weekStart(iso())] || 0;
    const now = new Date();
    if (!ui.cal) ui.cal = { y: now.getFullYear(), m: now.getMonth() };
    const { y, m } = ui.cal;
    const offset = (new Date(y, m, 1).getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
    const byDate = {}; for (const s of S.sessions) (byDate[s.date] = byDate[s.date] || []).push(s);
    let cells = '<span></span>'.repeat(offset);
    for (let d = 1; d <= nd; d++) {
      const k = `${y}-${pad(m + 1)}-${pad(d)}`, ss = byDate[k] || [];
      const cls = ss.some(s => s.letter !== 'R') ? ' has' : ss.length ? ' rec' : '';
      cells += `<button class="cd num${cls}${k === iso() ? ' today' : ''}${k === ui.day ? ' sel' : ''}" data-act="cal-day" data-v="${k}">${d}${ss.length ? `<small>${ss.map(s => s.letter).join('')}</small>` : ''}</button>`;
    }
    const dayList = ui.day ? (byDate[ui.day] || []) : [];
    const weeks = range(8).map(i => addDays(weekStart(iso()), -7 * (8 - i)));
    const vols = weeks.map(w => S.sessions.filter(s => weekStart(s.date) === w).reduce((a, s) => a + (s.volume || 0), 0));
    const bar = v => `<div class="bar100"><i style="width:${Math.min(100, v / tgt * 100)}%"></i></div>`;
    const recent = S.sessions.slice().reverse().slice(0, 30);
    return `<header class="top"><div class="eyebrow">Historique</div><h1>Progrès</h1></header>
      <div class="stats"><div class="stat"><div class="sv num" data-count="${weekStreak()}">${weekStreak()}</div><div class="sl">semaine${weekStreak() > 1 ? 's' : ''} tenue${weekStreak() > 1 ? 's' : ''} d'affilée</div></div><div class="stat"><div class="sv num"><span data-count="${wk}">${wk}</span><small>/${P.sessionsPerWeek}</small></div><div class="sl">séances cette semaine</div></div></div>
      <div class="stat wide"><div class="sl">Get-ups à vide cumulés, objectif ${tgt} par côté avant de charger</div><div class="gu"><span>Gauche</span><b class="num" data-count="${tot.G}">${tot.G}</b>${bar(tot.G)}</div><div class="gu"><span>Droit</span><b class="num" data-count="${tot.D}">${tot.D}</b>${bar(tot.D)}</div></div>
      <section class="block"><h2>Calendrier</h2><div class="calhead"><button class="btn" data-act="cal-nav" data-d="-1" aria-label="mois précédent">‹</button><strong>${MONTHS[m]} ${y}</strong><button class="btn" data-act="cal-nav" data-d="1" aria-label="mois suivant">›</button></div>
        <div class="cal">${DAY_ORDER.map(d => `<span class="cw">${DAY_SHORT[d]}</span>`).join('')}${cells}</div>
        ${ui.day ? (dayList.length ? dayList.map(r => sessionCard(r, true)).join('') : `<p class="small">Aucune séance le ${esc(longDate(ui.day))}.</p>`) : ''}</section>
      <section class="block" id="volBlock"><h2>Volume par semaine<span class="hint">reps x poids, en kg</span></h2>${barChart(weeks.map(shortDate), vols)}</section>
      <section class="block"><h2>Tests</h2>${testCharts() || '<p class="small">Aucun test enregistré. Lance-en un depuis l’onglet Tests.</p>'}</section>
      <section class="block"><h2>Séances</h2>${recent.length ? recent.map(r => sessionCard(r, false)).join('') : '<p class="small">Aucune séance validée pour l’instant.</p>'}</section>`;
  }

  /* ---------- Rendu : Tests ---------- */
  function bestOf(id) {
    const t = P.tests[id], recs = S.tests.filter(r => r.testId === id);
    if (!recs.length) return null;
    if (t.kind === 'chrono') {
      const full = recs.filter(r => r.parts.length === t.parts.length);
      if (!full.length) return null;
      const b = full.reduce((a, r) => r.total < a.total ? r : a);
      return `Meilleur : ${t.parts.map((p, i) => clock(b.parts[i])).join(' + ')} (${shortDate(b.date)})`;
    }
    const b = recs.reduce((a, r) => (r.reps.G + r.reps.D) > (a.reps.G + a.reps.D) ? r : a);
    return `Meilleur : gauche ${b.reps.G}, droit ${b.reps.D} (${shortDate(b.date)})`;
  }
  function renderTests() {
    const g = P.tests[P.goal.test];
    return `<header class="top"><h1>Tests</h1><div class="meta">Chronomètre tes tests et suis tes temps.</div></header>
      <div class="notice goal"><div class="eyebrow">Objectif long terme</div><h2>${esc(P.goal.title)}</h2><p>${esc(P.goal.text)}</p><p class="small">${esc(bestOf(P.goal.test) || 'Pas encore tenté. Il demande le swing à une main et le get-up chargé : vise-le après les 8 semaines.')}</p><button class="btn wide" data-act="test-open" data-id="${P.goal.test}">Lancer : ${esc(g.name)}</button></div>
      ${Object.entries(P.tests).filter(([id]) => id !== P.goal.test).map(([id, t]) => `<div class="tcard"><h3>${esc(t.name)}</h3><p class="small">${esc(t.desc)}</p>${bestOf(id) ? `<p class="best">${esc(bestOf(id))}</p>` : ''}<button class="btn wide" data-act="test-open" data-id="${id}">Lancer</button></div>`).join('')}`;
  }
  function renderOverlay() {
    ensureChrono();
    const T = ui.test;
    if (!T) { overlayEl.hidden = true; overlayEl.innerHTML = ''; if (sheetEl.hidden) document.body.classList.remove('locked'); return; }
    overlayEl.hidden = false; document.body.classList.add('locked');
    const t = P.tests[T.id];
    let body;
    if (t.kind === 'maxreps') {
      const st = side => `<div class="field"><label>${side === 'G' ? 'Côté gauche' : 'Côté droit'}</label><div class="step big"><button data-act="tt-rep" data-v="${side}" data-d="-1">−</button><span class="val num">${T.reps[side]}<small>reps</small></span><button data-act="tt-rep" data-v="${side}" data-d="1">+</button></div></div>`;
      body = `${st('G')}${st('D')}<button class="btn pri wide big" data-act="tt-save">Enregistrer</button>`;
    } else if (T.laps.length >= t.parts.length) {
      body = `<div class="results">${t.parts.map((p, i) => `<div class="res${T.laps[i] > p.target ? ' over' : ''}"><span>${esc(p.label)}</span><b class="num">${clock(T.laps[i])}</b><small>objectif ${clock(p.target)}</small></div>`).join('')}</div><button class="btn pri wide big" data-act="tt-save">Enregistrer</button><button class="btn ghost wide" data-act="tt-reset">Recommencer</button>`;
    } else {
      const p = t.parts[T.laps.length];
      const el = T.startAt ? (Date.now() - T.startAt) / 1000 : 0;
      body = `<div class="part">${t.parts.length > 1 ? `Partie ${T.laps.length + 1} / ${t.parts.length} · ` : ''}${esc(p.label)}</div><div class="target">Objectif ${clock(p.target)}</div>
        <div class="bigclock num${el > p.target ? ' over' : ''}" id="chrono">${clock(el)}</div>
        ${T.laps.map((l, i) => `<p class="small">${esc(t.parts[i].label)} : ${clock(l)}</p>`).join('')}
        <button class="btn pri wide huge" data-act="tt-go">${T.startAt ? 'Terminé' : 'Départ'}</button>`;
    }
    overlayEl.innerHTML = `<div class="ov" role="dialog" aria-modal="true" aria-labelledby="ov-t"><div class="ovtop"><button class="btn ghost" data-act="tt-close">Fermer</button></div><h2 class="ov-t" id="ov-t">${esc(t.name)}</h2><p class="small">${esc(t.desc)}</p>${body}</div>`;
  }

  /* ---------- Rendu : Réglages ---------- */
  function renderSettings() {
    const st = S.settings, auto = Math.floor(mainSessions().length / P.sessionsPerWeek) + 1;
    const levels = Object.keys(P.tracks).map(id => {
      const tr = P.tracks[id], ts = TS(id), lv = Math.min(ts.level, tr.levels.length - 1);
      return `<div class="lvl"><div><strong>${esc(trackName(id))}</strong><small>${esc(rxLabel(tr.levels[lv]))} · niveau ${lv + 1}/${tr.levels.length}${ts.capped ? ' · plafonné' : ''}</small></div><div class="step"><button data-act="lvl" data-v="${id}" data-d="-1" aria-label="niveau inférieur">−</button><button data-act="lvl" data-v="${id}" data-d="1" aria-label="niveau supérieur">+</button></div></div>`;
    }).join('');
    const unl = Object.entries(P.unlocks).map(([id, u]) => `<p class="small">${S.unlocked[id] ? `Acquis le ${shortDate(S.unlocked[id])}` : 'Pas encore'} : ${esc(u.label.split(' :')[0])}</p>`).join('');
    return `<header class="top"><h1>Réglages</h1></header>
      <div class="field"><label for="kbw">Poids du kettlebell</label><select id="kbw" data-change="weight">${P.weights.map(w => `<option value="${w}"${w === st.kbWeight ? ' selected' : ''}>${w} kg</option>`).join('')}</select><p class="small">En passant à un poids supérieur, les exercices plafonnés repartent à un niveau plus bas.</p></div>
      <div class="field"><label>Jours d'entraînement prévus</label><div class="days">${DAY_ORDER.map(d => `<button class="tog${st.days.includes(d) ? ' on' : ''}" data-act="day" data-v="${d}" aria-label="${DAYS[d]}" aria-pressed="${st.days.includes(d)}">${DAY_SHORT[d]}</button>`).join('')}</div><p class="small">Indicatif : tu peux t'entraîner n'importe quel jour, les séances s'enchaînent A, B, C.</p></div>
      <div class="field"><label for="wk">Semaine du programme</label><select id="wk" data-change="week"><option value="">Automatique (semaine ${auto})</option>${range(12).map(w => `<option value="${w}"${st.weekOverride === w ? ' selected' : ''}>Semaine ${w}</option>`).join('')}</select></div>
      <div class="field"><label>Son en fin de minuteur</label><div class="toggles"><button class="tog${st.sound ? ' on' : ''}" data-act="sound" aria-pressed="${st.sound}">${st.sound ? 'Activé' : 'Coupé'}</button></div><p class="small">Sur iPhone, le bouton silencieux coupe aussi le son, et Safari ne permet pas la vibration : un flash visuel la remplace.</p></div>
      <section class="block"><h2>Niveaux actuels</h2>${levels}</section>
      <section class="block"><h2>Déblocages</h2>${unl}</section>
      <section class="block"><h2>Sauvegarde</h2><p class="small">Tes données restent uniquement sur ce téléphone. Exporte-les régulièrement.</p><div class="row2"><button class="btn" data-act="export">Exporter</button><button class="btn" data-act="import">Importer</button></div></section>
      <section class="block"><h2>Crédits</h2><p class="small">Illustrations et données d’exercices : Exercise data by <a class="lnk" href="https://repdb.co" target="_blank" rel="noopener">RepDB (repdb.co)</a>. Images © RepDB, licence Free Tier, utilisées dans l’app uniquement.</p><p class="small">Schémas open book, respiration et poignets : dessins originaux de l’app.</p></section>
      <section class="block"><h2>Remise à zéro</h2><button class="btn ghost wide" data-act="reset">Tout effacer</button></section>
      <p class="small center">${esc(P.title)} · données v${S.v}</p>`;
  }

  /* ---------- Rendu : Exercices (bibliothèque) et fiche ---------- */
  function renderLibrary() {
    const groups = (window.EXERCISE_GROUPS || []).map(g => `<section class="block"><h2>${esc(g.label)}</h2>${g.ids.filter(id => P.exercises[id]).map(id => {
      const ex = exOf(id), f = fiche(id);
      return `<button class="librow" data-act="ex-open" data-ex="${id}"><span class="lt"><strong>${esc(ex.name)}</strong><small>${esc(f ? f.cues.join(' · ') : ex.cue)}</small></span>${f ? '<span class="badge">Fiche</span>' : ''}${ICON_CHEV}</button>`;
    }).join('')}</section>`).join('');
    const n = Object.keys(P.exercises).filter(id => fiche(id)).length;
    return `<header class="top"><h1>Exercices</h1><div class="meta">${n} fiche${n > 1 ? 's' : ''} détaillée${n > 1 ? 's' : ''} · touche un exercice pour voir comment le faire</div></header>${groups}`;
  }
  const ytUrl = q => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
  function sheetHtml(id) {
    const ex = exOf(id), f = fiche(id);
    const video = f && f.video ? `<a class="sh-vid" href="${ytUrl(f.video)}" target="_blank" rel="noopener" aria-label="Voir en vidéo sur YouTube">Vidéo</a>` : '';
    let body = '';
    if (f && f.images && f.images.length) {
      const cap = ['Départ', 'Fin'];
      body += `<div class="sh-fig"><div class="frames">${f.images.map((src, i) => `<img src="${esc(src)}" alt="${esc(ex.name)}, position ${cap[i] ? cap[i].toLowerCase() : i + 1}" width="512" height="512" decoding="async" class="${i === 0 ? 'on' : ''}">`).join('')}</div>
        ${f.imageNote ? `<p class="img-note">${esc(f.imageNote)}</p>` : ''}
        ${f.images.length > 1 ? `<div class="frame-tabs" role="group" aria-label="Position">${f.images.map((_, i) => `<button class="ft${i === 0 ? ' on' : ''}" data-act="frame" data-i="${i}" aria-pressed="${i === 0}">${cap[i] || i + 1}</button>`).join('')}</div>` : ''}</div>`;
    }
    if (f) {
      body += `<ul class="cues">${f.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ul>`;
      body += `<h3 class="sh-h">Étapes</h3><ol class="steps">${f.steps.map((st, i) => `<li><span class="stn num">${i + 1}</span><span><b>${esc(st.t)}</b> ${esc(st.s)}</span></li>`).join('')}</ol>`;
      body += `<h3 class="sh-h">À éviter</h3><ul class="mist">${f.mistakes.map(m => `<li>${ICON_X}<span>${esc(m.s)}</span></li>`).join('')}</ul>`;
      body += `<h3 class="sh-h">Muscles</h3><div class="mus">${f.muscles.main.map(m => `<span class="mc main">${esc(m)}</span>`).join('')}${f.muscles.also.map(m => `<span class="mc">${esc(m)}</span>`).join('')}</div>`;
      const dt = f.details || {};
      body += `<details class="sh-more"><summary>Détails</summary>
        <p class="sh-cue">${esc(ex.cue)}</p>${dt.intro ? `<p>${esc(dt.intro)}</p>` : ''}
        <ol class="dsteps">${f.steps.map(st => `<li><b>${esc(st.t)}.</b> ${esc(st.d)}</li>`).join('')}</ol>
        <ul class="dmist">${f.mistakes.map(m => `<li>${esc(m.d)}</li>`).join('')}</ul>
        ${dt.forYou ? `<p class="sh-you">${esc(dt.forYou)}</p>` : ''}
        ${f.video ? `<p class="small">Le bouton Vidéo ouvre une recherche YouTube : « ${esc(f.video)} ».</p>` : ''}</details>`;
    } else body += `<p class="sh-cue">${esc(ex.cue)}</p><p class="small">Fiche détaillée en préparation.</p>`;
    return `<div class="scrim" data-act="sheet-close"></div><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t"><div class="grab" aria-hidden="true"></div><div class="sh-head"><h2 id="sh-t">${esc(ex.name)}</h2>${video}<button class="sh-x" data-act="sheet-close" aria-label="Fermer la fiche">${ICON_X}</button></div><div class="sh-body">${body}</div></section>`;
  }
  // Alternance départ / fin de l'illustration
  let frameTimer = null;
  function showFrame(i) {
    sheetEl.querySelectorAll('.frames img').forEach((im, j) => im.classList.toggle('on', j === i));
    sheetEl.querySelectorAll('.ft').forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', String(j === i)); });
  }
  function startFrames() {
    clearInterval(frameTimer); frameTimer = null;
    const n = sheetEl.querySelectorAll('.frames img').length;
    if (n < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let i = 0;
    frameTimer = setInterval(() => { i = (i + 1) % n; showFrame(i); }, 1400);
  }
  const sheetEl = document.getElementById('sheet');
  let sheetReturn = null;
  function openSheet(id, from) {
    sheetReturn = from || null;
    sheetEl.innerHTML = sheetHtml(id);
    sheetEl.hidden = false;
    document.body.classList.add('locked');
    motion.sheetIn(sheetEl.querySelector('.sheet'), sheetEl.querySelector('.scrim'));
    const x = sheetEl.querySelector('.sh-x'); if (x) x.focus({ preventScroll: true });
    startFrames();
  }
  let sheetClosing = false;
  function closeSheet() {
    if (sheetEl.hidden || sheetClosing) return;
    sheetClosing = true;
    clearInterval(frameTimer); frameTimer = null;
    motion.sheetOut(sheetEl.querySelector('.sheet'), sheetEl.querySelector('.scrim'), () => {
      sheetClosing = false;
      sheetEl.hidden = true; sheetEl.innerHTML = '';
      if (!ui.test) document.body.classList.remove('locked');
      if (sheetReturn && document.contains(sheetReturn)) sheetReturn.focus({ preventScroll: true });
    });
  }
  // Glisser vers le bas pour fermer
  let drag = null;
  sheetEl.addEventListener('touchstart', e => {
    const sh = e.target.closest('.sheet'); if (!sh) return;
    const body = sh.querySelector('.sh-body');
    if (!e.target.closest('.grab, .sh-head') && body && body.scrollTop > 0) return;
    drag = { y: e.touches[0].clientY, dy: 0, sh };
  }, { passive: true });
  sheetEl.addEventListener('touchmove', e => {
    if (!drag) return;
    drag.dy = Math.max(0, e.touches[0].clientY - drag.y);
    motion.sheetDrag(drag.sh, drag.dy);
  }, { passive: true });
  const endDrag = () => {
    if (!drag) return;
    const { sh, dy } = drag; drag = null;
    if (dy > 110) closeSheet(); else motion.sheetBack(sh);
  };
  sheetEl.addEventListener('touchend', endDrag);
  sheetEl.addEventListener('touchcancel', endDrag);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  /* ---------- Rendu global ---------- */
  function render() {
    document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.v === ui.tab ? 'page' : 'false'));
    const r = { today: renderToday, library: renderLibrary, history: renderHistory, tests: renderTests, settings: renderSettings }[ui.tab];
    view.innerHTML = r();
    document.body.classList.toggle('focus-mode', ui.tab === 'today' && !ui.summary && started());
    renderOverlay();
    ensureClock();
  }

  /* ---------- Actions ---------- */
  function openTest(id, k) {
    ui.test = { id, k: k || null, startAt: null, laps: [], reps: { G: 0, D: 0 }, warned: false, from: document.activeElement };
    renderOverlay();
    const b = overlayEl.querySelector('.btn.pri'); if (b) b.focus({ preventScroll: true });
  }
  function saveTest() {
    const T = ui.test, t = P.tests[T.id];
    const rec = { id: 't' + Date.now(), testId: T.id, date: iso(), kbWeight: S.settings.kbWeight, parts: [], total: 0, reps: { G: 0, D: 0 }, getups: { G: 0, D: 0 } };
    let text;
    if (t.kind === 'maxreps') { rec.reps = { ...T.reps }; text = `gauche ${T.reps.G}, droit ${T.reps.D}`; }
    else {
      rec.parts = T.laps.slice(); rec.total = rec.parts.reduce((a, b) => a + b, 0);
      t.parts.forEach((p, i) => { if (p.getups && rec.parts[i] != null) { rec.getups.G += p.getups; rec.getups.D += p.getups; } });
      text = rec.parts.map(clock).join(' + ');
    }
    S.tests.push(rec);
    if (T.k && S.draft) { const it = allItems(S.draft).find(x => x.key === T.k); if (it) it.result = text; }
    const from = T.from; ui.test = null; save(); render(); toast('Test enregistré.');
    if (from && document.contains(from)) from.focus({ preventScroll: true });
  }
  function saveSession() {
    const d = S.draft, v = ui.v, date = iso();
    const record = {
      id: 's' + Date.now(), date, letter: d.letter, week: d.week, phase: d.phase, title: d.title,
      durationSec: v.minutes * 60, kbWeight: S.settings.kbWeight, feel: v.feel, pain: { ...v.pain }, note: v.note.trim(),
      blocks: clone(d.blocks),
    };
    record.volume = sessionVolume(record, record.kbWeight);
    record.getups = sessionGetups(record);
    record.sets = sessionProgress(record);
    const changes = applyProgression(record, record.pain, date);
    S.sessions.push(record);
    S.sessions.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    const unlocked = evaluateUnlocks();
    const buys = buySignals().filter(b => !S.dismissed[`${b.id}@${S.settings.kbWeight}`]);
    S.draft = null; ui.v = null; ui.letter = null; ui.quit = false;
    ui.summary = { record, changes, unlocked, buys };
    stopTimer(); keepAwake(false); save(); render(); window.scrollTo(0, 0);
    animateSummary();
  }
  function setWeight(w) {
    const old = S.settings.kbWeight;
    if (w > old) {
      let n = 0;
      for (const b of P.buySignals) for (const t of b.tracks) {
        const ts = S.tracks[t];
        if (ts && ts.capped) { Object.assign(ts, { level: P.tracks[t].restartLevel ?? 0, capped: false, streak: 0, fails: 0, painStreak: 0, since: iso() }); n++; }
      }
      if (n) toast(`${w} kg : ${n} exercice${n > 1 ? 's' : ''} plafonné${n > 1 ? 's' : ''} repart${n > 1 ? 'ent' : ''} plus bas.`);
    }
    S.settings.kbWeight = w; save(); render();
  }
  async function exportData() {
    const json = JSON.stringify(S, null, 2), name = `kettlebell-${iso()}.json`;
    try {
      const file = new File([json], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  document.getElementById('importFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!data || !Array.isArray(data.sessions) || !data.settings) throw new Error('format');
        S = normalize(data); save(); ui.summary = null; ui.v = null; render(); toast('Données importées.');
      } catch (err) { toast('Fichier invalide : rien n’a été modifié.'); }
      e.target.value = '';
    };
    r.readAsText(f);
  });

  const A = {
    'ex-open': (d, b) => openSheet(d.ex, b),
    'sheet-close': () => closeSheet(),
    frame: d => { clearInterval(frameTimer); frameTimer = null; showFrame(+d.i); },
    nav: d => {
      const order = ['today', 'library', 'history', 'tests', 'settings'];
      const dir = Math.sign(order.indexOf(d.v) - order.indexOf(ui.tab));
      const same = d.v === ui.tab;
      ui.tab = d.v; if (d.v !== 'today') ui.summary = null;
      render(); window.scrollTo(0, 0);
      if (!same) motion.tab(view, dir || 1);
      if (d.v === 'history' && !same) { motion.countUps(view, 0.4); motion.bars(view.querySelector('#volBlock svg')); }
    },
    pick: d => { if (!started()) { ui.letter = d.v; S.draft = null; render(); } },
    start: () => {
      S.draft = preview || currentSession();
      Object.assign(S.draft, { startedAt: Date.now(), skipped: [], warmupDone: false, ended: false });
      ui.quit = false; ui.v = null;
      keepAwake(true); save(); render(); window.scrollTo(0, 0);
      motion.stagger(view.querySelectorAll('#fcard > *'));
    },
    wtoggle: d => {
      const it = allItems(S.draft).find(x => x.key === d.k); if (!it) return;
      it.done = !it.done; save();
      const row = document.getElementById(`w-${it.key}`);
      if (row) { row.classList.toggle('on', it.done); row.setAttribute('aria-pressed', String(it.done)); if (it.done) motion.setDone(null, 0, row.querySelector('.wc')); }
      const { done, total } = liveProgress(S.draft);
      motion.bar(document.getElementById('progFill'), total ? done / total : 0);
      if (!focusUnit(S.draft) || focusUnit(S.draft).warmup !== true) patchFocus();
    },
    'warm-done': () => {
      const warm = S.draft.blocks.find(b => b.id === 'warmup');
      if (warm) warm.items.forEach(it => { it.done = true; });
      S.draft.warmupDone = true; save(); patchFocus();
    },
    finc: d => {
      const u = focusUnit(S.draft); if (!u || !u.it || u.i == null || u.j != null) return;
      const s = u.it.sets[u.i];
      s.v = Math.max(0, s.v + (u.it.kind === 'time' ? 5 : 1) * +d.d); save();
      const n = document.getElementById('fnum');
      if (n) { n.textContent = s.v; n.classList.toggle('low', s.v < s.t); motion.bump(n); }
    },
    fvalid: (d, b) => {
      const u = focusUnit(S.draft); if (!u || u.warmup) return;
      const it = u.it, rx = it.rx || {};
      motion.press(b);
      if (it.kind === 'simple') { it.done = true; save(); patchFocus(); return; }
      if (it.kind === 'time') {
        const s = it.sets[u.i], secs = s.v;
        const finish = () => { s.d = true; save(); patchFocus(); if (rx.rest > 0 && focusUnit(S.draft)) startRest(rx.rest); };
        const phases = rx.perSide
          ? [{ label: `${it.name} · côté gauche`, secs, kind: 'work' }, { label: `${it.name} · côté droit`, secs, kind: 'work' }]
          : [{ label: it.name, secs, kind: 'work' }];
        startTimer(phases, { onDone: finish }); timer.workSet = finish; return;
      }
      if (it.kind === 'emom') {
        const n = it.sets.length;
        startTimer(it.sets.map((_, i) => ({ label: `Minute ${i + 1} / ${n}`, sub: `${rx.reps} reps · ${it.name}`, secs: 60, kind: 'emom' })), {
          onPhaseEnd: i => { it.sets[i].d = true; save(); const { done, total } = liveProgress(S.draft); motion.bar(document.getElementById('progFill'), total ? done / total : 0); },
          onDone: () => patchFocus(),
        });
        timer.workSet = null; signal('phase'); return;
      }
      if (it.kind === 'ladder') {
        it.sets[u.i].rungs[u.j].d = true; save();
        const lad = x => !x || !x.sets[u.i] || x.sets[u.i].rungs.every(r => r.d);
        const restNow = lad(it) && lad(u.mate);
        patchFocus();
        if (restNow && rx.rest > 0 && focusUnit(S.draft)) startRest(rx.rest);
        return;
      }
      it.sets[u.i].d = true; save(); patchFocus();
      if (rx.rest > 0 && focusUnit(S.draft)) startRest(rx.rest);
    },
    skip: () => {
      const u = focusUnit(S.draft); if (!u || u.warmup || !u.it) return;
      S.draft.skipped = [...(S.draft.skipped || []), u.it.key]; save(); patchFocus();
      toast(`${u.it.name} passé : son niveau ne bouge pas.`);
    },
    quit: () => { ui.quit = true; render(); const b = view.querySelector('.qpanel .btn'); if (b) b.focus({ preventScroll: true }); },
    'quit-close': () => { ui.quit = false; render(); },
    'finish-now': () => { S.draft.ended = true; ui.quit = false; stopTimer(); save(); render(); window.scrollTo(0, 0); },
    resume: () => { S.draft.ended = false; save(); render(); },
    't-add': () => { const p = timer.phases[timer.idx]; if (!p) return; timer.endAt += 15000; p.total += 15; tickTimer(); },
    't-mini': () => { timer.mini = true; renderTimer(); },
    't-full': () => { timer.mini = false; renderTimer(); },
    't-stop': () => { const emom = timer.phases[timer.idx] && timer.phases[timer.idx].kind === 'emom'; stopTimer(); if (emom) patchFocus(); },
    't-finish': () => { const f = timer.workSet; stopTimer(); if (f) f(); },
    abandon: (d, b) => confirmTap(b, 'abandon', 'Confirmer l’abandon', () => { S.draft = null; ui.letter = null; ui.quit = false; ui.v = null; stopTimer(); keepAwake(false); save(); render(); }),
    'v-min': d => { ui.v.minutes = Math.max(1, ui.v.minutes + +d.d * (ui.v.minutes >= 10 ? 5 : 1)); const o = view.querySelector('.more'); const open = o && o.open; render(); const o2 = view.querySelector('.more'); if (o2 && open) o2.open = true; },
    'v-feel': d => { ui.v.feel = +d.v; view.querySelectorAll('[data-act="v-feel"]').forEach(x => { const on = x.dataset.v === d.v; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); },
    'v-pain': (d, b) => { ui.v.pain[d.v] = !ui.v.pain[d.v]; b.classList.toggle('on', ui.v.pain[d.v]); b.classList.toggle('bad', ui.v.pain[d.v]); b.setAttribute('aria-pressed', String(ui.v.pain[d.v])); },
    'v-tech': (d, b) => { const it = allItems(S.draft).find(x => x.key === d.k); it.techOk = !it.techOk; save(); b.className = `tog${it.techOk ? ' on' : ' bad on'}`; b.textContent = it.techOk ? 'Oui' : 'Non'; b.setAttribute('aria-pressed', String(it.techOk)); },
    'save-session': () => { if (!ui.v || !ui.v.feel) { toast('Choisis ton ressenti de 1 à 5.'); return; } saveSession(); },
    'summary-close': () => { ui.summary = null; render(); window.scrollTo(0, 0); },
    'prop-yes': d => {
      const p = S.proposals[+d.i]; if (!p) return;
      const ts = TS(p.track); Object.assign(ts, { level: Math.max(0, ts.level - 1), streak: 0, fails: 0, painStreak: 0, since: iso(), capped: false });
      S.proposals.splice(+d.i, 1); save(); render(); toast('Niveau abaissé.');
    },
    'prop-no': d => {
      const p = S.proposals[+d.i]; if (!p) return;
      Object.assign(TS(p.track), { fails: 0, painStreak: 0, since: iso() });
      S.proposals.splice(+d.i, 1); save(); render();
    },
    'buy-ok': d => { S.dismissed[d.v] = true; save(); render(); },
    'test-open': d => openTest(d.id, d.k),
    'tt-go': () => {
      const T = ui.test;
      if (!T.startAt) { T.startAt = Date.now(); T.warned = false; signal('phase'); }
      else { T.laps.push((Date.now() - T.startAt) / 1000); T.startAt = null; signal('end'); }
      renderOverlay();
    },
    'tt-rep': d => { ui.test.reps[d.v] = Math.max(0, ui.test.reps[d.v] + +d.d); renderOverlay(); },
    'tt-reset': () => { ui.test.laps = []; ui.test.startAt = null; renderOverlay(); },
    'tt-save': () => saveTest(),
    'tt-close': (d, b) => {
      const close = () => { const from = ui.test.from; ui.test = null; renderOverlay(); if (from && document.contains(from)) from.focus({ preventScroll: true }); };
      if (ui.test.startAt || ui.test.laps.length) confirmTap(b, 'ttclose', 'Fermer sans enregistrer ?', close);
      else close();
    },
    'cal-nav': d => { let { y, m } = ui.cal; m += +d.d; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } ui.cal = { y, m }; render(); },
    'cal-day': d => { ui.day = ui.day === d.v ? null : d.v; render(); },
    'sess-del': (d, b) => confirmTap(b, 'del' + d.v, 'Confirmer (niveaux inchangés)', () => { S.sessions = S.sessions.filter(s => s.id !== d.v); save(); render(); }),
    day: d => { const n = +d.v, a = S.settings.days; S.settings.days = a.includes(n) ? a.filter(x => x !== n) : [...a, n]; save(); render(); },
    sound: () => { S.settings.sound = !S.settings.sound; save(); render(); if (S.settings.sound) signal('tick'); },
    lvl: d => {
      const tr = P.tracks[d.v], ts = TS(d.v);
      ts.level = Math.max(0, Math.min(tr.levels.length - 1, ts.level + +d.d));
      Object.assign(ts, { streak: 0, fails: 0, painStreak: 0, since: iso(), capped: false });
      S.proposals = S.proposals.filter(p => p.track !== d.v); save(); render();
    },
    export: () => exportData(),
    import: () => document.getElementById('importFile').click(),
    reset: (d, b) => confirmTap(b, 'reset', 'Toucher encore pour tout effacer', () => {
      S = defaultState(); ui.summary = null; ui.v = null; ui.letter = null; stopTimer(); save(); render(); toast('Données effacées.');
    }),
  };

  document.addEventListener('click', e => {
    unlockAudio();
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const fn = A[b.dataset.act];
    if (fn) fn(b.dataset, b);
  });
  document.addEventListener('touchstart', unlockAudio, { passive: true });
  document.addEventListener('input', e => { if (e.target.id === 'note' && ui.v) ui.v.note = e.target.value; });
  document.addEventListener('change', e => {
    const c = e.target.dataset && e.target.dataset.change;
    if (c === 'weight') setWeight(+e.target.value);
    if (c === 'week') { S.settings.weekOverride = e.target.value ? +e.target.value : null; save(); render(); }
  });

  // Horloges : elles ne tournent que lorsqu'elles sont visibles (batterie).
  let clockIv = null, chronoIv = null;
  function tickClock() {
    const el = document.getElementById('elapsed');
    if (el && S.draft && S.draft.startedAt) el.textContent = clock((Date.now() - S.draft.startedAt) / 1000);
  }
  function ensureClock() {
    const need = ui.tab === 'today' && !ui.summary && started() && !!focusUnit(S.draft) && document.visibilityState === 'visible';
    if (need && !clockIv) clockIv = setInterval(tickClock, 1000);
    if (!need && clockIv) { clearInterval(clockIv); clockIv = null; }
  }
  function tickChrono() {
    const T = ui.test; if (!T || !T.startAt) return;
    const t = P.tests[T.id], p = t.parts && t.parts[T.laps.length]; if (!p) return;
    const el = document.getElementById('chrono'), s = (Date.now() - T.startAt) / 1000;
    if (el) { el.textContent = clock(s); el.classList.toggle('over', s > p.target); }
    if (s > p.target && !T.warned) { T.warned = true; signal('phase'); }
  }
  function ensureChrono() {
    const need = !!(ui.test && ui.test.startAt) && document.visibilityState === 'visible';
    if (need && !chronoIv) chronoIv = setInterval(tickChrono, 250);
    if (!need && chronoIv) { clearInterval(chronoIv); chronoIv = null; }
  }
  document.addEventListener('visibilitychange', () => { tickClock(); tickChrono(); ensureClock(); ensureChrono(); });

  if (S.draft && S.draft.startedAt) keepAwake(true);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  render();
})();
