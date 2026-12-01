/*
 * Noms affichés des séances. Les lettres A, B, C (et R pour la récup) restent dans les données
 * et dans l'enchaînement interne, mais ne sont jamais montrées : une séance porte le nom du jour
 * où elle est faite, avec son accent en sous-titre.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { P } from '@/data';
import { DAYS, iso, longDate, parseIso } from './util';

const dayOf = (d: string) => DAYS[parseIso(d).getDay()];
/** « Séance du mardi » (date du jour, ou date de début d'une séance en cours). */
export const sessionName = (date: string) => `Séance du ${dayOf(date)}`;
/** « Séance du mardi 2 décembre » (historique). */
export const sessionNameLong = (date: string) => `Séance du ${longDate(date)}`;
/** Accent court d'une séance, d'après sa lettre interne et sa phase. */
export function accentOf(letter: string, phaseId?: number) {
  if (letter === 'R') return P.recovery.accent || 'récup active';
  const ph = P.phases.find(p => p.id === phaseId) || P.phases[0];
  return ph.sessions[letter]?.accent || '';
}
/** « Semaine 2 · accent hanches & tirage » (semaine du programme). */
export const sessionLine = (s: { week: number; letter: string; phase?: number }) => `Semaine ${s.week} · accent ${accentOf(s.letter, s.phase)}`;
/** Date de référence d'une séance : début si elle est en cours, sinon aujourd'hui. */
export const sessionDate = (sess: any) => (sess?.startedAt ? iso(new Date(sess.startedAt)) : iso());
