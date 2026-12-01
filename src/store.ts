/*
 * Magasin d'état : un seul objet S (le même format qu'avant, clé kettlebell.v1), muté comme dans
 * la version vanilla puis sauvegardé. Les composants s'abonnent avec useApp() ; seuls ceux qui
 * lisent l'état se mettent à jour (rendu ciblé).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useSyncExternalStore } from 'react';
import { loadState, saveState, buildSession, nextLetter, programWeek, type State, type Summary } from '@/engine/engine';

export type Tab = 'home' | 'library' | 'tests' | 'settings';
export type UI = {
  tab: Tab;
  letter: string | null;
  summary: Summary | null;
  sheet: string | null;           // id d'exercice de la fiche ouverte
  session: boolean;               // mode séance plein écran affiché
  picker: boolean;                // panneau « choisir la séance » ouvert
  test: { id: string; k: string | null } | null;
  quit: boolean;
  back: number;                   // mode focus : nombre d'unités en arrière (glisser)
  form: { minutes: number; feel: number | null; pain: Record<string, boolean>; note: string } | null;
  toast: { id: number; text: string } | null;
};

let S: State = loadState();
let ui: UI = { tab: 'home', letter: null, summary: null, sheet: null, session: false, picker: false, test: null, quit: false, back: 0, form: null, toast: null };
let version = 0;
const subs = new Set<() => void>();
const emit = () => { version++; subs.forEach(f => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export const getS = () => S;
export const getUI = () => ui;

/** Modifie l'état, le sauvegarde et prévient l'interface. */
export function commit(fn?: (S: State) => void) {
  fn?.(S);
  if (!saveState(S)) toast('Sauvegarde impossible. Exporte tes données dans Réglages.');
  emit();
}
export function replaceState(next: State) { S = next; commit(); }
export function setUI(patch: Partial<UI> | ((u: UI) => Partial<UI>)) {
  ui = { ...ui, ...(typeof patch === 'function' ? patch(ui) : patch) };
  emit();
}
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string) {
  ui = { ...ui, toast: { id: Date.now(), text } }; emit();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui = { ...ui, toast: null }; emit(); }, 3200);
}

export function useApp() {
  useSyncExternalStore(subscribe, () => version);
  return { S, ui };
}

/* Séance affichée : la séance en cours, sinon un aperçu construit à la demande (non sauvegardé). */
let preview: any = null;
let previewKey = '';
export function currentSession(): any {
  if (S.draft) return S.draft;
  const letter = ui.letter || nextLetter(S), week = programWeek(S);
  const key = `${letter}|${week}|${version}`;
  if (key !== previewKey) { preview = buildSession(S, letter, week); previewKey = key; }
  return preview;
}
export const started = () => !!(S.draft && S.draft.startedAt);

/* Lance la séance choisie (A, B, C ou Récup) en mode plein écran. */
export function startSession() {
  const sess = currentSession();
  commit(S => { S.draft = sess; Object.assign(S.draft, { startedAt: Date.now(), skipped: [], warmupDone: false, ended: false }); });
  setUI({ session: true, picker: false, quit: false, form: null, back: 0 });
}
