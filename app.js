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
  const FEEL = ['Épuisé', 'Dur', 'Correct', 'Bien', 'Excellent'];

  /* ---------- État ---------- */
  function defaultState() {
    return {
      v: 1,
      settings: { kbWeight: P.defaults.kbWeight, days: [...P.defaults.days], weekOverride: null, sound: true },
      tracks: {}, sessions: [], tests: [], draft: null, proposals: [], unlocked: {}, dismissed: {},
    };
  }
  function normalize(s) {
    const d = defaultState();
    if (!s || typeof s !== 'object') return d;
    return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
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

  /* ---------- Minuteur (repos, effort, EMOM) ---------- */
  const timer = { phases: [], idx: 0, endAt: 0, iv: null, onPhaseEnd: null, onDone: null, lastTick: null };
  function startTimer(phases, opts = {}) {
    stopTimer();
    Object.assign(timer, { phases, idx: 0, onPhaseEnd: opts.onPhaseEnd || null, onDone: opts.onDone || null, lastTick: null });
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
    const el = document.getElementById('tval'); if (el) el.textContent = clock(left);
  }
  function renderTimer() {
    const p = timer.phases[timer.idx];
    if (!timer.iv || !p) { timerEl.hidden = true; document.body.classList.remove('has-timer'); return; }
    timerEl.hidden = false; document.body.classList.add('has-timer');
    timerEl.className = `timer ${p.kind}`;
    const btns = p.kind === 'rest'
      ? '<button data-act="t-add">+15 s</button><button data-act="t-stop">Passer</button>'
      : p.kind === 'work' ? '<button data-act="t-finish">Fini</button><button data-act="t-stop">Annuler</button>'
      : '<button data-act="t-stop">Arrêter</button>';
    timerEl.innerHTML = `<div class="tl"><div class="tlabel">${esc(p.label)}</div><div class="tval num" id="tval">${clock((timer.endAt - Date.now()) / 1000)}</div></div><div class="tbtns">${btns}</div>`;
  }

  /* ---------- Toast et double tap ---------- */
  let toastT = null;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, 3200);
  }
  function confirmTap(b, id, label, fn) {
    if (ui.confirm === id) { ui.confirm = null; clearTimeout(ui.confirmT); fn(); return; }
    ui.confirm = id; const old = b.textContent; b.textContent = label; b.classList.add('danger');
    clearTimeout(ui.confirmT);
    ui.confirmT = setTimeout(() => { ui.confirm = null; b.textContent = old; b.classList.remove('danger'); }, 4000);
  }

  /* ---------- Rendu : Aujourd'hui ---------- */
  function currentSession() {
    if (S.draft) return S.draft;
    preview = buildSession(ui.letter || nextLetter(), programWeek());
    return preview;
  }
  function stepper(k, i, s, unit) {
    const low = s.v < s.t ? ' low' : '';
    return `<div class="step"><button data-act="inc" data-k="${k}" data-i="${i}" data-d="-1" aria-label="moins">−</button><span class="val num${low}">${s.v}${unit ? `<small>${unit}</small>` : ''}</span><button data-act="inc" data-k="${k}" data-i="${i}" data-d="1" aria-label="plus">+</button></div>`;
  }
  function itemBody(it) {
    const k = it.key;
    if (it.kind === 'sets') return it.sets.map((s, i) => `<div class="set${s.d ? ' on' : ''}"><span class="sn">${i + 1}</span>${stepper(k, i, s, '')}<button class="chk${s.d ? ' on' : ''}" data-act="set" data-k="${k}" data-i="${i}" aria-label="valider la série">${ICON_CHECK}</button></div>`).join('');
    if (it.kind === 'time') return it.sets.map((s, i) => `<div class="set${s.d ? ' on' : ''}"><span class="sn">${i + 1}</span>${stepper(k, i, s, 's')}${s.d
      ? `<button class="chk on" data-act="set" data-k="${k}" data-i="${i}" aria-label="annuler">${ICON_CHECK}</button>`
      : `<button class="chk go" data-act="go" data-k="${k}" data-i="${i}">Lancer</button>`}</div>`).join('');
    if (it.kind === 'ladder') return it.sets.map((s, i) => `<div class="ladder"><span class="sn">${i + 1}</span><div class="rungs" style="--n:${s.rungs.length}">${s.rungs.map((r, j) => `<button class="rung num${r.d ? ' on' : ''}" data-act="rung" data-k="${k}" data-i="${i}" data-j="${j}">${r.t}</button>`).join('')}</div></div>`).join('');
    if (it.kind === 'emom') return `<div class="minutes">${it.sets.map((s, i) => `<button class="mn num${s.d ? ' on' : ''}" data-act="set" data-k="${k}" data-i="${i}">${i + 1}</button>`).join('')}</div><button class="btn wide" data-act="emom" data-k="${k}">Lancer l'EMOM, ${it.rx.minutes} min</button>`;
    if (it.kind === 'test') return `<button class="btn wide${it.result ? '' : ' pri'}" data-act="test-open" data-id="${it.test}" data-k="${k}">${it.result ? `Résultat : ${esc(it.result)}. Refaire` : 'Lancer le test'}</button>`;
    return '';
  }
  function itemHtml(it) {
    const done = itemComplete(it) ? ' done' : '';
    if (it.kind === 'simple') {
      return `<article class="item simple${done}"><div class="srow"><div><h3>${esc(it.name)}</h3><div class="rx">${esc(it.label)}</div></div><button class="chk${it.done ? ' on' : ''}" data-act="simple" data-k="${it.key}" aria-label="fait">${ICON_CHECK}</button></div><p class="cue">${esc(it.cue)}</p></article>`;
    }
    return `<article class="item${done}"><div class="ihead"><h3>${esc(it.name)}</h3><div class="rx">${esc(it.rx ? rxLabel(it.rx) : '')}${it.rx && it.rx.rest ? ` · repos ${it.rx.rest} s` : ''}</div></div><p class="cue">${esc(it.cue)}</p>${itemBody(it)}</article>`;
  }
  function notesHtml(sess) {
    const notes = [];
    const today = iso();
    const last = mainSessions().slice(-1)[0];
    if (!S.draft && last && last.date === today) notes.push('Séance déjà validée aujourd’hui.');
    else if (!S.draft && last && last.date === addDays(today, -1) && sess.letter !== 'R') notes.push('Tu t’es entraîné hier. Si le dos tire, choisis Récup.');
    if (!S.settings.days.includes(new Date().getDay())) notes.push('Jour de repos dans ton planning. Tu peux quand même t’entraîner.');
    if (sess.week > P.totalWeeks) notes.push(`Les ${P.totalWeeks} semaines sont bouclées : la phase Densité continue et tes niveaux progressent toujours.`);
    if (S.draft && S.draft.startedAt && iso(new Date(S.draft.startedAt)) !== today) notes.push(`Séance commencée le ${longDate(iso(new Date(S.draft.startedAt)))}.`);
    return notes.map(n => `<p class="note">${esc(n)}</p>`).join('');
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
    if (ui.validating && S.draft) return renderValidate(S.draft);
    const phase = P.phases.find(p => p.id === sess.phase);
    const next = nextLetter();
    const chips = [...P.rotation, 'R'].map(L => `<button class="chip${L === sess.letter ? ' on' : ''}" data-act="pick" data-v="${L}"${S.draft ? ' disabled' : ''}>${L === 'R' ? 'Récup' : L}${L === next ? '<small>prévue</small>' : ''}</button>`).join('');
    const blocks = sess.blocks.map((b, i) => {
      if (!b.items.length) return '';
      const def = P.blocks.find(x => x.id === b.id);
      return `<section class="block"><h2><span class="bn num">${pad(i + 1)}</span>${esc(def.label)}${def.hint ? `<span class="hint">${esc(def.hint)}</span>` : ''}</h2>${b.items.map(itemHtml).join('')}</section>`;
    }).join('');
    const started = S.draft && S.draft.startedAt;
    return `<header class="top"><div class="eyebrow">Aujourd'hui · ${longDate(iso())}</div><h1>${esc(sess.title)}</h1><div class="meta">Semaine ${sess.week} · ${esc(sess.letter === 'R' ? 'Récupération' : phase.name)} · ${S.settings.kbWeight} kg${started ? ` · <span class="live num" id="elapsed">${clock((Date.now() - S.draft.startedAt) / 1000)}</span>` : ''}</div></header>
      ${proposalsHtml()}${buyHtml()}${notesHtml(sess)}
      <div class="chips">${chips}</div>
      ${S.draft ? '' : '<p class="hint-line">Coche une première série pour démarrer la séance.</p>'}
      <p class="focus">${esc(sess.focus)}</p>
      ${blocks}
      <div class="actions"><button class="btn pri wide big" data-act="validate-open"${S.draft ? '' : ' disabled'}>Valider la séance</button>${S.draft ? '<button class="btn ghost wide" data-act="abandon">Abandonner la séance</button>' : ''}</div>
      <p class="goal-line">Objectif long terme : ${esc(P.goal.title)}. ${esc(P.goal.text)}</p>`;
  }
  function renderValidate(d) {
    const v = ui.v;
    const tracked = allItems(d).filter(it => it.track && itemTouched(it));
    const missing = allItems(d).filter(it => it.kind !== 'simple' && it.kind !== 'test' && itemTouched(it) && !itemComplete(it)).length;
    const untouched = allItems(d).filter(it => it.track && !itemTouched(it)).length;
    return `<header class="top"><div class="eyebrow">Valider</div><h1>${esc(d.title)}</h1><div class="meta">Semaine ${d.week} · ${S.settings.kbWeight} kg</div></header>
      <div class="field"><label>Durée réelle</label><div class="step big"><button data-act="v-min" data-d="-1">−</button><span class="val num">${v.minutes}<small>min</small></span><button data-act="v-min" data-d="1">+</button></div></div>
      <div class="field"><label>Ressenti</label><div class="feel">${FEEL.map((f, i) => `<button class="${v.feel === i + 1 ? 'on' : ''}" data-act="v-feel" data-v="${i + 1}"><span class="num">${i + 1}</span><small>${f}</small></button>`).join('')}</div></div>
      <div class="field"><label>Gêne pendant la séance</label><div class="toggles">${P.painZones.map(z => `<button class="tog${v.pain[z.id] ? ' on bad' : ''}" data-act="v-pain" data-v="${z.id}">${esc(z.label)}</button>`).join('')}</div><p class="small">Une gêne gèle la progression des exercices qui sollicitent cette zone.</p></div>
      ${tracked.length ? `<div class="field"><label>Technique propre</label>${tracked.map(it => `<div class="techrow"><span>${esc(it.name)}</span><button class="tog${it.techOk ? ' on' : ' bad on'}" data-act="v-tech" data-k="${it.key}">${it.techOk ? 'Oui' : 'Non'}</button></div>`).join('')}</div>` : ''}
      ${missing ? `<p class="note">${missing} exercice${missing > 1 ? 's' : ''} incomplet${missing > 1 ? 's' : ''} : pas de progression pour ${missing > 1 ? 'eux' : 'lui'} cette fois.</p>` : ''}
      ${untouched ? `<p class="note">${untouched} exercice${untouched > 1 ? 's' : ''} non commencé${untouched > 1 ? 's' : ''} : ignoré${untouched > 1 ? 's' : ''}, niveau inchangé.</p>` : ''}
      <div class="field"><label for="note">Note</label><textarea id="note" rows="3" placeholder="Sensations, charge, douleur...">${esc(v.note)}</textarea></div>
      <div class="actions"><button class="btn pri wide big" data-act="save-session">Enregistrer la séance</button><button class="btn ghost wide" data-act="validate-cancel">Retour à la séance</button></div>`;
  }
  function renderSummary() {
    const { record, changes, unlocked, buys } = ui.summary;
    const tag = { up: 'Monte', cap: 'Plafond', ok: 'Réussi', hold: 'Maintenu' };
    return `<header class="top"><div class="eyebrow">Séance enregistrée</div><h1>${esc(record.letter === 'R' ? 'Récup' : `Séance ${record.letter}`)}</h1><div class="meta">${Math.round(record.durationSec / 60)} min · ${fmtNum(record.volume)} kg soulevés · ${record.getups.G} get-ups / côté</div></header>
      ${unlocked.map(u => `<div class="notice buy"><div class="eyebrow">Débloqué</div><p>${esc(u)}</p></div>`).join('')}
      ${buys.map(b => `<div class="notice buy"><div class="eyebrow">Palier suivant : ${nextWeight()} kg</div><p>${esc(b.text)}</p></div>`).join('')}
      ${changes.length ? `<section class="block"><h2>Progression</h2>${changes.map(c => `<div class="chg ${c.kind}"><span class="tag">${tag[c.kind]}</span><div><strong>${esc(c.name)}</strong><p>${esc(c.text)}</p></div></div>`).join('')}</section>` : '<p class="note">Séance sans progression : récupération ou exercices fixes.</p>'}
      ${S.proposals.length ? proposalsHtml() : ''}
      <div class="actions"><button class="btn pri wide big" data-act="summary-close">Terminé</button></div>`;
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
      <div class="stats"><div class="stat"><div class="sv num">${weekStreak()}</div><div class="sl">semaine${weekStreak() > 1 ? 's' : ''} tenue${weekStreak() > 1 ? 's' : ''} d'affilée</div></div><div class="stat"><div class="sv num">${wk}<small>/${P.sessionsPerWeek}</small></div><div class="sl">séances cette semaine</div></div></div>
      <div class="stat wide"><div class="sl">Get-ups à vide cumulés, objectif ${tgt} par côté avant de charger</div><div class="gu"><span>Gauche</span><b class="num">${tot.G}</b>${bar(tot.G)}</div><div class="gu"><span>Droit</span><b class="num">${tot.D}</b>${bar(tot.D)}</div></div>
      <section class="block"><h2>Calendrier</h2><div class="calhead"><button class="btn" data-act="cal-nav" data-d="-1" aria-label="mois précédent">‹</button><strong>${MONTHS[m]} ${y}</strong><button class="btn" data-act="cal-nav" data-d="1" aria-label="mois suivant">›</button></div>
        <div class="cal">${DAY_ORDER.map(d => `<span class="cw">${DAY_SHORT[d]}</span>`).join('')}${cells}</div>
        ${ui.day ? (dayList.length ? dayList.map(r => sessionCard(r, true)).join('') : `<p class="small">Aucune séance le ${esc(longDate(ui.day))}.</p>`) : ''}</section>
      <section class="block"><h2>Volume par semaine<span class="hint">reps x poids, en kg</span></h2>${barChart(weeks.map(shortDate), vols)}</section>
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
    return `<header class="top"><div class="eyebrow">Tests chronométrés</div><h1>Tests</h1></header>
      <div class="notice goal"><div class="eyebrow">Objectif long terme</div><h2>${esc(P.goal.title)}</h2><p>${esc(P.goal.text)}</p><p class="small">${esc(bestOf(P.goal.test) || 'Pas encore tenté. Il demande le swing à une main et le get-up chargé : vise-le après les 8 semaines.')}</p><button class="btn wide" data-act="test-open" data-id="${P.goal.test}">Lancer : ${esc(g.name)}</button></div>
      ${Object.entries(P.tests).filter(([id]) => id !== P.goal.test).map(([id, t]) => `<div class="tcard"><h3>${esc(t.name)}</h3><p class="small">${esc(t.desc)}</p>${bestOf(id) ? `<p class="best">${esc(bestOf(id))}</p>` : ''}<button class="btn wide" data-act="test-open" data-id="${id}">Lancer</button></div>`).join('')}`;
  }
  function renderOverlay() {
    const T = ui.test;
    if (!T) { overlayEl.hidden = true; document.body.classList.remove('locked'); return; }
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
    overlayEl.innerHTML = `<div class="ov"><div class="ovtop"><button class="btn ghost" data-act="tt-close">Fermer</button></div><div class="eyebrow">${esc(t.name)}</div><p class="small">${esc(t.desc)}</p>${body}</div>`;
  }

  /* ---------- Rendu : Réglages ---------- */
  function renderSettings() {
    const st = S.settings, auto = Math.floor(mainSessions().length / P.sessionsPerWeek) + 1;
    const levels = Object.keys(P.tracks).map(id => {
      const tr = P.tracks[id], ts = TS(id), lv = Math.min(ts.level, tr.levels.length - 1);
      return `<div class="lvl"><div><strong>${esc(trackName(id))}</strong><small>${esc(rxLabel(tr.levels[lv]))} · niveau ${lv + 1}/${tr.levels.length}${ts.capped ? ' · plafonné' : ''}</small></div><div class="step"><button data-act="lvl" data-v="${id}" data-d="-1" aria-label="niveau inférieur">−</button><button data-act="lvl" data-v="${id}" data-d="1" aria-label="niveau supérieur">+</button></div></div>`;
    }).join('');
    const unl = Object.entries(P.unlocks).map(([id, u]) => `<p class="small">${S.unlocked[id] ? `Acquis le ${shortDate(S.unlocked[id])}` : 'Pas encore'} : ${esc(u.label.split(' :')[0])}</p>`).join('');
    return `<header class="top"><div class="eyebrow">Réglages</div><h1>Réglages</h1></header>
      <div class="field"><label for="kbw">Poids du kettlebell</label><select id="kbw" data-change="weight">${P.weights.map(w => `<option value="${w}"${w === st.kbWeight ? ' selected' : ''}>${w} kg</option>`).join('')}</select><p class="small">En passant à un poids supérieur, les exercices plafonnés repartent à un niveau plus bas.</p></div>
      <div class="field"><label>Jours d'entraînement prévus</label><div class="days">${DAY_ORDER.map(d => `<button class="tog${st.days.includes(d) ? ' on' : ''}" data-act="day" data-v="${d}" aria-label="${DAYS[d]}">${DAY_SHORT[d]}</button>`).join('')}</div><p class="small">Indicatif : tu peux t'entraîner n'importe quel jour, les séances s'enchaînent A, B, C.</p></div>
      <div class="field"><label for="wk">Semaine du programme</label><select id="wk" data-change="week"><option value="">Automatique (semaine ${auto})</option>${range(12).map(w => `<option value="${w}"${st.weekOverride === w ? ' selected' : ''}>Semaine ${w}</option>`).join('')}</select></div>
      <div class="field"><label>Son en fin de minuteur</label><div class="toggles"><button class="tog${st.sound ? ' on' : ''}" data-act="sound">${st.sound ? 'Activé' : 'Coupé'}</button></div><p class="small">Sur iPhone, le bouton silencieux coupe aussi le son, et Safari ne permet pas la vibration : un flash visuel la remplace.</p></div>
      <section class="block"><h2>Niveaux actuels</h2>${levels}</section>
      <section class="block"><h2>Déblocages</h2>${unl}</section>
      <section class="block"><h2>Sauvegarde</h2><p class="small">Tes données restent uniquement sur ce téléphone. Exporte-les régulièrement.</p><div class="row2"><button class="btn" data-act="export">Exporter</button><button class="btn" data-act="import">Importer</button></div></section>
      <section class="block"><h2>Remise à zéro</h2><button class="btn ghost wide" data-act="reset">Tout effacer</button></section>
      <p class="small center">${esc(P.title)} · données v${S.v}</p>`;
  }

  /* ---------- Rendu global ---------- */
  function render() {
    document.querySelectorAll('nav.tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.v === ui.tab ? 'page' : 'false'));
    const r = { today: renderToday, history: renderHistory, tests: renderTests, settings: renderSettings }[ui.tab];
    view.innerHTML = r();
    renderOverlay();
  }

  /* ---------- Actions ---------- */
  function editItem(k) {
    if (!S.draft) S.draft = preview;
    if (!S.draft.startedAt) { S.draft.startedAt = Date.now(); keepAwake(true); }
    return allItems(S.draft).find(it => it.key === k);
  }
  function openTest(id, k) { ui.test = { id, k: k || null, startAt: null, laps: [], reps: { G: 0, D: 0 }, warned: false }; renderOverlay(); }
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
    if (T.k) { const it = editItem(T.k); if (it) it.result = text; }
    ui.test = null; save(); render(); toast('Test enregistré.');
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
    const changes = applyProgression(record, record.pain, date);
    S.sessions.push(record);
    S.sessions.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    const unlocked = evaluateUnlocks();
    const buys = buySignals().filter(b => !S.dismissed[`${b.id}@${S.settings.kbWeight}`]);
    S.draft = null; ui.validating = false; ui.v = null; ui.letter = null;
    ui.summary = { record, changes, unlocked, buys };
    stopTimer(); keepAwake(false); save(); render(); window.scrollTo(0, 0);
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
        S = normalize(data); save(); ui.summary = null; ui.validating = false; render(); toast('Données importées.');
      } catch (err) { toast('Fichier invalide : rien n’a été modifié.'); }
      e.target.value = '';
    };
    r.readAsText(f);
  });

  const A = {
    nav: d => { ui.tab = d.v; if (d.v !== 'today') ui.summary = null; render(); window.scrollTo(0, 0); },
    pick: d => { if (!S.draft) { ui.letter = d.v; render(); } },
    set: d => {
      const it = editItem(d.k), s = it.sets[+d.i]; s.d = !s.d;
      save(); render();
      if (s.d && it.kind !== 'emom' && it.rx.rest > 0) startRest(it.rx.rest);
    },
    inc: d => { const it = editItem(d.k), s = it.sets[+d.i]; s.v = Math.max(0, s.v + (it.kind === 'time' ? 5 : 1) * +d.d); save(); render(); },
    rung: d => {
      const it = editItem(d.k), s = it.sets[+d.i], r = s.rungs[+d.j]; r.d = !r.d;
      save(); render();
      if (r.d && s.rungs.every(x => x.d) && it.rx.rest > 0) startRest(it.rx.rest);
    },
    simple: d => { const it = editItem(d.k); it.done = !it.done; save(); render(); },
    go: d => {
      const it = editItem(d.k), s = it.sets[+d.i], secs = s.v;
      save(); render();
      const phases = it.rx.perSide
        ? [{ label: `${it.name} · côté gauche`, secs, kind: 'work' }, { label: `${it.name} · côté droit`, secs, kind: 'work' }]
        : [{ label: it.name, secs, kind: 'work' }];
      startTimer(phases, { onDone: () => { s.d = true; save(); render(); if (it.rx.rest > 0) startRest(it.rx.rest); } });
      timer.workSet = () => { s.d = true; save(); render(); if (it.rx.rest > 0) startRest(it.rx.rest); };
    },
    emom: d => {
      const it = editItem(d.k), n = it.sets.length;
      save(); render();
      startTimer(it.sets.map((_, i) => ({ label: `Minute ${i + 1} / ${n} · ${it.rx.reps} reps`, secs: 60, kind: 'emom' })),
        { onPhaseEnd: i => { it.sets[i].d = true; save(); render(); } });
      signal('phase');
    },
    't-add': () => { timer.endAt += 15000; tickTimer(); },
    't-stop': () => stopTimer(),
    't-finish': () => { const f = timer.workSet; stopTimer(); if (f) f(); },
    abandon: (d, b) => confirmTap(b, 'abandon', 'Confirmer l’abandon', () => { S.draft = null; ui.letter = null; stopTimer(); keepAwake(false); save(); render(); }),
    'validate-open': () => {
      if (!S.draft) return;
      ui.validating = true;
      ui.v = { minutes: Math.max(1, Math.round((Date.now() - (S.draft.startedAt || Date.now())) / 60000)), feel: null, pain: {}, note: '' };
      render(); window.scrollTo(0, 0);
    },
    'validate-cancel': () => { ui.validating = false; render(); },
    'v-min': d => { ui.v.minutes = Math.max(1, ui.v.minutes + +d.d * (ui.v.minutes >= 10 ? 5 : 1)); render(); },
    'v-feel': d => { ui.v.feel = +d.v; render(); },
    'v-pain': d => { ui.v.pain[d.v] = !ui.v.pain[d.v]; render(); },
    'v-tech': d => { const it = allItems(S.draft).find(x => x.key === d.k); it.techOk = !it.techOk; save(); render(); },
    'save-session': () => { if (!ui.v.feel) { toast('Choisis ton ressenti de 1 à 5.'); return; } saveSession(); },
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
      if (ui.test.startAt || ui.test.laps.length) confirmTap(b, 'ttclose', 'Fermer sans enregistrer ?', () => { ui.test = null; renderOverlay(); });
      else { ui.test = null; renderOverlay(); }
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
      S = defaultState(); ui.summary = null; ui.validating = false; ui.letter = null; stopTimer(); save(); render(); toast('Données effacées.');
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

  // Horloges : durée de séance et chrono de test
  setInterval(() => {
    const el = document.getElementById('elapsed');
    if (el && S.draft && S.draft.startedAt) el.textContent = clock((Date.now() - S.draft.startedAt) / 1000);
  }, 1000);
  setInterval(() => {
    const T = ui.test; if (!T || !T.startAt) return;
    const t = P.tests[T.id], p = t.parts && t.parts[T.laps.length]; if (!p) return;
    const el = document.getElementById('chrono'), s = (Date.now() - T.startAt) / 1000;
    if (el) { el.textContent = clock(s); el.classList.toggle('over', s > p.target); }
    if (s > p.target && !T.warned) { T.warned = true; signal('phase'); }
  }, 250);

  if (S.draft && S.draft.startedAt) keepAwake(true);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  render();
})();
