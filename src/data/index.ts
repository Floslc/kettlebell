// Données du programme : program.js et exercises.js sont repris tels quels de la version précédente.
// Ils s'enregistrent sur window (PROGRAM, EXERCISES, EXERCISE_GROUPS) ; on les relit ici, typés.
import './program.js';
import './exercises.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Rx = {
  type: 'sets' | 'time' | 'ladder' | 'emom';
  sets?: number; reps?: number; secs?: number; rest?: number;
  ladders?: number; top?: number; minutes?: number;
  perSide?: boolean; note?: string;
};
export type Exercise = { name: string; cue: string; loaded?: boolean; pain?: string[]; repSecs?: number };
export type Track = { ex: string; side?: 'G' | 'D'; levels: Rx[]; restartLevel?: number };
export type Slot = {
  ex?: string; track?: string; rx?: Rx; simple?: string; test?: string;
  weeks?: number[]; skipWeeks?: number[]; requires?: string;
  replaceIf?: { unlock: string; ex: string; track: string };
};
export type SessionDef = { accent?: string; focus?: string; title?: string; warmup?: Slot[]; technique: Slot[]; main: Slot[]; cooldown: Slot[] };
export type Phase = { id: number; name: string; from: number; to: number | null; warmup: Slot[]; sessions: Record<string, SessionDef> };
export type TestDef = { name: string; kind: 'chrono' | 'maxreps'; desc: string; parts?: { label: string; target: number; getups?: number }[] };
export type Program = {
  version: number; title: string;
  defaults: { kbWeight: number; weightStep: number; days: number[] };
  weights: number[]; rotation: string[]; sessionsPerWeek: number; totalWeeks: number;
  rules: { successesToProgress: number; stallDaysBeforeDeload: number; minFailsBeforeDeload: number; painStreakBeforeDeload: number };
  painZones: { id: string; label: string }[];
  getupCounter: { ex: string; target: number };
  goal: { title: string; text: string; test: string };
  blocks: { id: string; label: string; hint: string }[];
  exercises: Record<string, Exercise>;
  tracks: Record<string, Track>;
  unlocks: Record<string, any>;
  buySignals: { id: string; tracks: string[]; text: string }[];
  tests: Record<string, TestDef>;
  phases: Phase[];
  recovery: SessionDef & { title: string; focus: string; warmup: Slot[] };
};
export type Fiche = {
  images?: string[]; imageNote?: string; cues: string[];
  steps: { t: string; s: string; d: string }[];
  mistakes: { s: string; d: string }[];
  muscles: { main: string[]; also: string[] };
  details?: { intro?: string; forYou?: string };
  video?: string; sameAs?: string;
};

const w = window as any;
export const P: Program = w.PROGRAM;
export const EXERCISES: Record<string, Fiche> = w.EXERCISES || {};
export const EXERCISE_GROUPS: { label: string; ids: string[] }[] = w.EXERCISE_GROUPS || [];

export const fiche = (id: string): Fiche | null => {
  const f = EXERCISES[id];
  if (f && f.sameAs) return EXERCISES[f.sameAs] || null;
  return f || null;
};
export const exOf = (id: string): Exercise => P.exercises[id] || { name: id, cue: '' };
