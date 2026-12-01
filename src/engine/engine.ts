/*
 * Moteur de l'app : portage fonction par fonction de app.js (version vanilla).
 * Aucune règle d'entraînement ici : tout vient de program.js. L'état S est passé en paramètre
 * pour pouvoir tester chaque fonction ; la logique, les noms et les messages sont inchangés.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { P, exOf, type Rx } from '@/data';
import { iso, diffDays, clone, range, clock, shortDate, weekStart, addDays } from './util';

export const KEY = 'kettlebell.v1';
export const DATA_VERSION = 2;

export type TrackState = { level: number; streak: number; fails: number; painStreak: number; since: string; capped: boolean };
export type Item = any;
export type Session = any;
export type State = {
  v: number;
  settings: { kbWeight: number; days: number[]; weekOverride: number | null; sound: boolean; animatedBg?: boolean };
  tracks: Record<string, TrackState>;
  sessions: any[]; tests: any[]; draft: Session | null;
  proposals: { track: string; reason: string }[];
  unlocked: Record<string, string>; dismissed: Record<string, boolean>;
};
export type Change = { kind: 'up' | 'cap' | 'ok' | 'hold'; name: string; text: string };

/* ---------- État ---------- */
export function defaultState(): State {
  return {
    v: DATA_VERSION,
    settings: { kbWeight: P.defaults.kbWeight, days: [...P.defaults.days], weekOverride: null, sound: true, animatedBg: true },
    tracks: {}, sessions: [], tests: [], draft: null, proposals: [], unlocked: {}, dismissed: {},
  };
}
// Migrations : chaque version ajoute sans rien supprimer. Les sauvegardes importées passent aussi par ici.
export function migrate(s: any) {
  if (!s.v) s.v = 1;
  if (s.v < 2) {
    for (const r of s.sessions || []) if (!r.sets && Array.isArray(r.blocks)) r.sets = sessionProgress(r);
    s.v = 2;
  }
  return s;
}
export function normalize(s: unknown): State {
  const d = defaultState();
  if (!s || typeof s !== 'object') return d;
  const m = migrate(JSON.parse(JSON.stringify(s)));
  return { ...d, ...m, settings: { ...d.settings, ...(m.settings || {}) } };
}
export function loadState(storage: Storage = localStorage): State {
  try { const raw = storage.getItem(KEY); if (raw) return normalize(JSON.parse(raw)); } catch { /* stockage indisponible */ }
  return defaultState();
}
export function saveState(S: State, storage: Storage = localStorage): boolean {
  try { storage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; }
}

/* ---------- Programme ---------- */
export const sideName = (side?: string | null) => (side === 'G' ? ' gauche' : side === 'D' ? ' droit' : '');
export const trackName = (id: string) => { const t = P.tracks[id]; return exOf(t.ex).name + sideName(t.side); };
export function TS(S: State, id: string): TrackState {
  if (!S.tracks[id]) S.tracks[id] = { level: 0, streak: 0, fails: 0, painStreak: 0, since: iso(), capped: false };
  return S.tracks[id];
}
export function rxLabel(rx?: Rx | null) {
  if (!rx) return '';
  const side = rx.perSide ? ' / côté' : '';
  let s = '';
  if (rx.type === 'sets') s = `${rx.sets} x ${rx.reps}${side}`;
  else if (rx.type === 'time') s = `${rx.sets} x ${rx.secs} s${side}`;
  else if (rx.type === 'ladder') s = `${rx.ladders} x (${range(rx.top!).join('-')})`;
  else if (rx.type === 'emom') s = `EMOM ${rx.minutes} min, ${rx.reps} reps`;
  return rx.note ? `${s} · ${rx.note}` : s;
}
export const rxShort = (rx: Rx) => rxLabel({ ...rx, note: undefined });
export const mainSessions = (S: State) => S.sessions.filter(s => s.letter !== 'R');
export const programWeek = (S: State) => S.settings.weekOverride || Math.floor(mainSessions(S).length / P.sessionsPerWeek) + 1;
export const phaseFor = (w: number) => P.phases.find(p => w >= p.from && (p.to == null || w <= p.to)) || P.phases[P.phases.length - 1];
export function nextLetter(S: State) {
  const last = mainSessions(S).slice(-1)[0];
  if (!last) return P.rotation[0];
  return P.rotation[(P.rotation.indexOf(last.letter) + 1) % P.rotation.length];
}
const isUnlocked = (S: State, id: string) => !!S.unlocked[id];
function slotActive(S: State, sl: any, week: number) {
  if (sl.weeks && !sl.weeks.includes(week)) return false;
  if (sl.skipWeeks && sl.skipWeeks.includes(week)) return false;
  if (sl.requires && !isUnlocked(S, sl.requires)) return false;
  return true;
}
function makeSets(rx: Rx) {
  const n = rx.type === 'emom' ? rx.minutes! : rx.type === 'ladder' ? rx.ladders! : rx.sets!;
  return Array.from({ length: n }, () => rx.type === 'ladder'
    ? { rungs: range(rx.top!).map(t => ({ t, d: false })) }
    : { t: rx.type === 'time' ? rx.secs : rx.reps, v: rx.type === 'time' ? rx.secs : rx.reps, d: false });
}
function makeItem(S: State, slot: any, key: string): Item {
  let s = slot;
  if (s.replaceIf && isUnlocked(S, s.replaceIf.unlock)) s = { ...s, rx: undefined, ...s.replaceIf, replaceIf: null };
  if (s.test) { const t = P.tests[s.test]; return { key, kind: 'test', test: s.test, name: t.name, cue: t.desc, result: null }; }
  const track = s.track ? P.tracks[s.track] : null;
  const exId = s.ex || track!.ex;
  const side = track ? track.side || null : null;
  const ex = exOf(exId);
  const base = { key, ex: exId, name: ex.name + sideName(side), cue: ex.cue, side };
  if (s.simple) return { ...base, kind: 'simple', label: s.simple, done: false };
  let rx = s.rx, level = null;
  if (track) { level = Math.min(TS(S, s.track).level, track.levels.length - 1); rx = track.levels[level]; }
  return { ...base, kind: rx.type, track: s.track || null, level, rx: clone(rx), sets: makeSets(rx), techOk: true };
}
export function buildSession(S: State, letter: string, week: number): Session {
  const phase = phaseFor(week);
  const def: any = letter === 'R' ? P.recovery : phase.sessions[letter];
  const src: any = { warmup: letter === 'R' ? P.recovery.warmup : phase.warmup, technique: def.technique, main: def.main, cooldown: def.cooldown };
  return {
    letter, week, phase: phase.id, focus: def.focus, startedAt: null,
    title: letter === 'R' ? P.recovery.title : `Séance ${letter}`,
    blocks: P.blocks.map(b => ({ id: b.id, items: (src[b.id] || []).filter((sl: any) => slotActive(S, sl, week)).map((sl: any, i: number) => makeItem(S, sl, `${b.id}-${i}`)) })),
  };
}
export const allItems = (sess: Session): Item[] => sess.blocks.flatMap((b: any) => b.items);
export function itemTouched(it: Item) {
  if (it.kind === 'simple') return it.done;
  if (it.kind === 'test') return !!it.result;
  if (it.kind === 'ladder') return it.sets.some((s: any) => s.rungs.some((r: any) => r.d));
  return it.sets.some((s: any) => s.d);
}
export function itemComplete(it: Item) {
  if (it.kind === 'simple') return it.done;
  if (it.kind === 'test') return !!it.result;
  if (it.kind === 'ladder') return it.sets.every((s: any) => s.rungs.every((r: any) => r.d));
  return it.sets.every((s: any) => s.d && s.v >= s.t);
}
function itemReps(it: Item) {
  if (it.kind === 'ladder') return it.sets.reduce((a: number, s: any) => a + s.rungs.filter((r: any) => r.d).reduce((b: number, r: any) => b + r.t, 0), 0);
  if (it.kind === 'sets' || it.kind === 'emom') return it.sets.filter((s: any) => s.d).reduce((a: number, s: any) => a + s.v, 0) * (it.rx.perSide ? 2 : 1);
  return 0;
}
export const sessionVolume = (sess: Session, w: number) => allItems(sess).reduce((a, it) => a + (it.ex && exOf(it.ex).loaded ? itemReps(it) * w : 0), 0);
export function sessionGetups(sess: Session) {
  const g = { G: 0, D: 0 };
  for (const it of allItems(sess)) {
    if (it.ex !== P.getupCounter.ex || !it.sets) continue;
    for (const s of it.sets) if (s.d) { g.G += s.v; g.D += s.v; }
  }
  return g;
}
export function getupTotals(S: State) {
  const t = { G: 0, D: 0 };
  for (const r of [...S.sessions, ...S.tests]) { t.G += r.getups?.G || 0; t.D += r.getups?.D || 0; }
  return t;
}
export function painZonesFor(it: Item) {
  const z = new Set<string>();
  for (const p of exOf(it.ex).pain || []) {
    if (p === 'poignet') { if (it.side) z.add(it.side === 'G' ? 'poignetG' : 'poignetD'); else { z.add('poignetG'); z.add('poignetD'); } }
    else z.add(p);
  }
  return [...z];
}

/* ---------- Avancement et mode focus ---------- */
export function itemUnits(it: Item): boolean[] {
  if (it.kind === 'simple') return [!!it.done];
  if (it.kind === 'test') return [!!it.result];
  if (it.kind === 'ladder') return it.sets.map((s: any) => s.rungs.every((r: any) => r.d));
  return it.sets.map((s: any) => !!s.d);
}
export function sessionProgress(sess: Session) {
  let done = 0, total = 0;
  for (const it of sess.blocks.flatMap((b: any) => b.items)) for (const u of itemUnits(it)) { total++; if (u) done++; }
  return { done, total };
}
export const isSkipped = (sess: Session, it: Item) => !!(sess && (sess.skipped || []).includes(it.key));
export function liveProgress(sess: Session) {
  let done = 0, total = 0;
  for (const it of allItems(sess)) {
    if (isSkipped(sess, it)) continue;
    if (it.kind === 'ladder') { for (const s of it.sets) for (const r of s.rungs) { total++; if (r.d) done++; } continue; }
    for (const u of itemUnits(it)) { total++; if (u) done++; }
  }
  return { done, total };
}
export type Unit = { warmup?: true; items?: Item[]; it?: Item; i?: number; j?: number; mate?: Item | null };
function ladderMate(items: Item[], n: number) {
  const a = items[n], b = items[n + 1];
  return b && b.kind === 'ladder' && a.kind === 'ladder' && b.ex === a.ex && a.side && b.side && a.side !== b.side ? b : null;
}
// Toutes les unités dans l'ordre du mode focus : l'échauffement (une carte), puis chaque série.
// Press gauche / droit en échelle : alternés barreau par barreau.
export function unitSeq(sess: Session): Unit[] {
  const seq: Unit[] = [];
  const warm = sess.blocks.find((b: any) => b.id === 'warmup');
  if (warm && warm.items.length) seq.push({ warmup: true, items: warm.items });
  const items = sess.blocks.filter((b: any) => b.id !== 'warmup').flatMap((b: any) => b.items).filter((it: Item) => !isSkipped(sess, it));
  for (let n = 0; n < items.length; n++) {
    const it = items[n];
    if (it.kind === 'simple' || it.kind === 'test' || it.kind === 'emom') { seq.push({ it }); continue; }
    if (it.kind === 'ladder') {
      const mate = ladderMate(items, n), pair = mate ? [it, mate] : [it];
      const L = Math.max(...pair.map((x: Item) => x.sets.length));
      for (let i = 0; i < L; i++) {
        const top = Math.max(...pair.map((x: Item) => (x.sets[i] ? x.sets[i].rungs.length : 0)));
        for (let j = 0; j < top; j++) for (const x of pair) {
          if (x.sets[i] && x.sets[i].rungs[j]) seq.push({ it: x, i, j, mate: x === it ? mate : it });
        }
      }
      if (mate) n++;
      continue;
    }
    it.sets.forEach((_: any, i: number) => seq.push({ it, i }));
  }
  return seq;
}
export function unitDone(sess: Session, u: Unit) {
  if (u.warmup) return !!sess.warmupDone || u.items!.every((it: Item) => it.done);
  const it = u.it;
  if (it.kind === 'simple') return !!it.done;
  if (it.kind === 'test') return !!it.result;
  if (it.kind === 'emom') return it.sets.every((s: any) => s.d);
  if (it.kind === 'ladder') return !!it.sets[u.i!].rungs[u.j!].d;
  return !!it.sets[u.i!].d;
}
export function focusUnit(sess: Session | null): Unit | null {
  if (!sess || sess.ended) return null;
  return unitSeq(sess).find(u => !unitDone(sess, u)) || null;
}
export function unitLabel(u: Unit | null) {
  if (!u) return '';
  if (u.warmup) return 'Échauffement';
  const it = u.it;
  if (it.kind === 'ladder') { const t = it.sets[u.i!].rungs[u.j!].t; return `${it.name}, ${t} rep${t > 1 ? 's' : ''}`; }
  if ((it.kind === 'sets' || it.kind === 'time') && it.sets.length > 1) return `${it.name}, série ${u.i! + 1}`;
  return it.name;
}
export const itemDose = (it: Item) => (it.kind === 'simple' ? it.label : it.kind === 'test' ? 'test chronométré' : rxShort(it.rx));
export function estimateMin(sess: Session) {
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

/* ---------- Progression ---------- */
export function applyProgression(S: State, sess: Session, pain: Record<string, boolean>, date: string): Change[] {
  const R = P.rules, out: Change[] = [];
  for (const it of allItems(sess)) {
    if (!it.track || !itemTouched(it)) continue;
    const tr = P.tracks[it.track], ts = TS(S, it.track), name = trackName(it.track);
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
      let reason: string | null = null;
      if (ts.painStreak >= R.painStreakBeforeDeload) reason = 'gêne signalée 2 séances de suite';
      else if (diffDays(ts.since, date) >= R.stallDaysBeforeDeload && ts.fails >= R.minFailsBeforeDeload) reason = 'bloqué depuis 2 semaines';
      if (reason && ts.level > 0 && !S.proposals.some(p => p.track === it.track)) S.proposals.push({ track: it.track, reason });
      out.push({ kind: 'hold', name, text: hurt ? 'Gêne signalée : niveau gelé.' : !it.techOk ? 'Technique à revoir : même niveau.' : 'Séries incomplètes : même niveau.' });
    }
  }
  return out;
}
export function evaluateUnlocks(S: State) {
  const newly: string[] = [];
  for (const [id, u] of Object.entries(P.unlocks)) {
    if (S.unlocked[id]) continue;
    let ok = false;
    if (u.type === 'getupCumul') { const c = getupTotals(S); ok = c.G >= u.perSide && c.D >= u.perSide; }
    else if (u.type === 'trackLevel') {
      const recent = mainSessions(S).slice(-u.noPainSessions);
      ok = TS(S, u.track).level >= u.minLevel && recent.length >= u.noPainSessions && recent.every(s => !s.pain?.[u.noPainZone]);
    }
    if (ok) { S.unlocked[id] = iso(); newly.push(u.label); }
  }
  return newly;
}
export const buySignals = (S: State) => P.buySignals.filter(b => b.tracks.every(t => S.tracks[t]?.capped));
export const nextWeight = (S: State) => S.settings.kbWeight + P.defaults.weightStep;

export type EndForm = { minutes: number; feel: number; pain: Record<string, boolean>; note: string };
export type Summary = { record: any; changes: Change[]; unlocked: string[]; buys: { id: string; text: string }[] };
// Enregistre la séance en cours et applique les règles : identique à saveSession() de la version vanilla.
export function saveSession(S: State, v: EndForm, date = iso(), now = Date.now()): Summary {
  const d = S.draft;
  const record: any = {
    id: 's' + now, date, letter: d.letter, week: d.week, phase: d.phase, title: d.title,
    durationSec: v.minutes * 60, kbWeight: S.settings.kbWeight, feel: v.feel, pain: { ...v.pain }, note: v.note.trim(),
    blocks: clone(d.blocks),
  };
  record.volume = sessionVolume(record, record.kbWeight);
  record.getups = sessionGetups(record);
  record.sets = sessionProgress(record);
  const changes = applyProgression(S, record, record.pain, date);
  S.sessions.push(record);
  S.sessions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const unlocked = evaluateUnlocks(S);
  const buys = buySignals(S).filter(b => !S.dismissed[`${b.id}@${S.settings.kbWeight}`]);
  S.draft = null;
  return { record, changes, unlocked, buys };
}
// Changement de poids : les exercices plafonnés repartent plus bas (même règle qu'avant).
export function setWeight(S: State, w: number) {
  let n = 0;
  if (w > S.settings.kbWeight) {
    for (const b of P.buySignals) for (const t of b.tracks) {
      const ts = S.tracks[t];
      if (ts && ts.capped) { Object.assign(ts, { level: P.tracks[t].restartLevel ?? 0, capped: false, streak: 0, fails: 0, painStreak: 0, since: iso() }); n++; }
    }
  }
  S.settings.kbWeight = w;
  return n;
}
export type TestRun = { id: string; k: string | null; laps: number[]; reps: { G: number; D: number } };
export function saveTest(S: State, T: TestRun, date = iso(), now = Date.now()) {
  const t = P.tests[T.id];
  const rec: any = { id: 't' + now, testId: T.id, date, kbWeight: S.settings.kbWeight, parts: [], total: 0, reps: { G: 0, D: 0 }, getups: { G: 0, D: 0 } };
  let text: string;
  if (t.kind === 'maxreps') { rec.reps = { ...T.reps }; text = `gauche ${T.reps.G}, droit ${T.reps.D}`; }
  else {
    rec.parts = T.laps.slice(); rec.total = rec.parts.reduce((a: number, b: number) => a + b, 0);
    t.parts!.forEach((p, i) => { if (p.getups && rec.parts[i] != null) { rec.getups.G += p.getups; rec.getups.D += p.getups; } });
    text = rec.parts.map(clock).join(' + ');
  }
  S.tests.push(rec);
  if (T.k && S.draft) { const it = allItems(S.draft).find(x => x.key === T.k); if (it) it.result = text; }
  return rec;
}

/* ---------- Historique ---------- */
export function weekCounts(S: State) { const m: Record<string, number> = {}; for (const s of mainSessions(S)) { const k = weekStart(s.date); m[k] = (m[k] || 0) + 1; } return m; }
export function weekStreak(S: State, today = iso()) {
  const m = weekCounts(S); let k = weekStart(today); let n = 0;
  if ((m[k] || 0) < P.sessionsPerWeek) k = addDays(k, -7);
  while ((m[k] || 0) >= P.sessionsPerWeek) { n++; k = addDays(k, -7); }
  return n;
}
export function doneText(it: Item) {
  if (it.kind === 'simple') return it.done ? 'fait' : 'non fait';
  if (it.kind === 'test') return it.result || 'non fait';
  if (it.kind === 'ladder') return `${it.sets.filter((s: any) => s.rungs.every((r: any) => r.d)).length} / ${it.sets.length} échelles`;
  if (it.kind === 'emom') return `${it.sets.filter((s: any) => s.d).length} / ${it.sets.length} min`;
  const d = it.sets.filter((s: any) => s.d);
  return d.length ? d.map((s: any) => (it.kind === 'time' && s.held ? `G ${s.held.G} s / D ${s.held.D} s` : s.v + (it.kind === 'time' ? ' s' : ''))).join(' · ') : 'non fait';
}
export function bestOf(S: State, id: string) {
  const t = P.tests[id], recs = S.tests.filter(r => r.testId === id);
  if (!recs.length) return null;
  if (t.kind === 'chrono') {
    const full = recs.filter(r => r.parts.length === t.parts!.length);
    if (!full.length) return null;
    const b = full.reduce((a, r) => (r.total < a.total ? r : a));
    return `Meilleur : ${t.parts!.map((_, i) => clock(b.parts[i])).join(' + ')} (${shortDate(b.date)})`;
  }
  const b = recs.reduce((a, r) => ((r.reps.G + r.reps.D) > (a.reps.G + a.reps.D) ? r : a));
  return `Meilleur : gauche ${b.reps.G}, droit ${b.reps.D} (${shortDate(b.date)})`;
}
