/*
 * Minuteur (repos, chrono d'effort, EMOM) : moteur à pas de 200 ms basé sur l'heure de fin
 * (ne dérive pas si l'iPhone ralentit l'onglet). Pause / reprise, et arrêt qui rapporte
 * l'avancement (phase en cours, secondes écoulées) pour enregistrer la durée tenue.
 * Seul l'affichage du minuteur s'abonne à ce module.
 */
import { useSyncExternalStore } from 'react';
import { signal } from './feedback';

export type PhaseKind = 'rest' | 'work' | 'emom' | 'prep' | 'switch';
export type Phase = { label: string; secs: number; total: number; kind: PhaseKind; sub?: string };
type Opts = {
  onPhaseEnd?: (i: number, p: Phase) => void;
  onDone?: () => void;
  /** Arrêt par l'utilisateur : phase en cours et secondes écoulées dans cette phase. */
  onStop?: (idx: number, elapsedInPhase: number) => void;
  next?: () => string;
  /** Chrono d'effort : tap = pause / reprise, bouton « Arrêter ». */
  chrono?: boolean;
};

const t = {
  phases: [] as Phase[], idx: 0, endAt: 0, iv: 0 as unknown as ReturnType<typeof setInterval> | 0,
  lastTick: null as number | null, mini: false, opts: {} as Opts, pausedLeft: null as number | null,
};
let snap = { running: false, phase: null as Phase | null, left: 0, idx: 0, count: 0, mini: false, next: '', paused: false, chrono: false };
const subs = new Set<() => void>();
const leftNow = () => (t.pausedLeft != null ? t.pausedLeft : Math.max(0, (t.endAt - Date.now()) / 1000));
function publish() {
  const p = t.phases[t.idx] || null;
  snap = { running: !!t.iv && !!p, phase: p, left: p ? leftNow() : 0, idx: t.idx, count: t.phases.length, mini: t.mini, next: t.opts.next ? t.opts.next() : '', paused: t.pausedLeft != null, chrono: !!t.opts.chrono };
  subs.forEach(f => f());
}
export function useTimer() {
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => snap);
}

export function startTimer(phases: Omit<Phase, 'total'>[], opts: Opts = {}) {
  if (t.iv) clearInterval(t.iv);
  Object.assign(t, { phases: phases.map(p => ({ ...p, total: p.secs })), idx: 0, lastTick: null, opts, pausedLeft: null, mini: opts.chrono ? false : t.mini });
  t.endAt = Date.now() + phases[0].secs * 1000;
  t.iv = setInterval(tick, 200);
  publish();
}
export const startRest = (secs: number, next?: () => string) => startTimer([{ label: 'Repos', secs, kind: 'rest' }], { next });
export function stopTimer() {
  if (t.iv) clearInterval(t.iv);
  t.iv = 0; t.phases = []; t.pausedLeft = null;
  publish();
}
/** Arrêt demandé par l'utilisateur : rapporte l'avancement au chrono, puis arrête. */
export function userStop() {
  const p = t.phases[t.idx], idx = t.idx, cb = t.opts.onStop;
  const elapsed = p ? p.total - leftNow() : 0;
  stopTimer();
  cb?.(idx, elapsed);
}
export function togglePause() {
  if (!t.iv) return;
  if (t.pausedLeft == null) t.pausedLeft = leftNow();
  else { t.endAt = Date.now() + t.pausedLeft * 1000; t.pausedLeft = null; t.lastTick = null; }
  publish();
}
export const timerRunning = () => !!t.iv;
export function addTime(s = 15) { const p = t.phases[t.idx]; if (!p) return; if (t.pausedLeft != null) t.pausedLeft += s; else t.endAt += s * 1000; p.total += s; publish(); }
export function setMini(mini: boolean) { t.mini = mini; publish(); }
export const currentKind = () => t.phases[t.idx]?.kind;

function tick() {
  const p = t.phases[t.idx]; if (!p) return;
  if (t.pausedLeft != null) return; // en pause
  const left = (t.endAt - Date.now()) / 1000;
  const sec = Math.ceil(left);
  if (sec <= 3 && sec > 0 && t.lastTick !== sec) { t.lastTick = sec; signal('tick'); }
  if (left <= 0) {
    const i = t.idx;
    t.opts.onPhaseEnd?.(i, p);
    t.idx++;
    if (t.idx >= t.phases.length) { signal('end'); const cb = t.opts.onDone; stopTimer(); cb?.(); return; }
    t.endAt += t.phases[t.idx].secs * 1000; t.lastTick = null;
    signal('phase');
  }
  publish();
}
document.addEventListener('visibilitychange', () => { if (t.iv) tick(); });
