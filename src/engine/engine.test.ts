/* eslint-disable @typescript-eslint/no-explicit-any */
// Tests de non-régression : la version React doit relire tes données telles quelles
// et appliquer exactement les mêmes règles que la version vanilla.
import { describe, it, expect, beforeEach } from 'vitest';
import {
  KEY, defaultState, normalize, loadState, saveState, buildSession, allItems, saveSession,
  sessionProgress, unitSeq, focusUnit, programWeek, nextLetter, type State,
} from './engine';

function completeAll(sess: any) {
  for (const it of allItems(sess)) {
    if (it.kind === 'simple') it.done = true;
    else if (it.kind === 'test') it.result = '4:50';
    else if (it.kind === 'ladder') it.sets.forEach((s: any) => s.rungs.forEach((r: any) => { r.d = true; }));
    else it.sets.forEach((s: any) => { s.d = true; });
  }
  return sess;
}
function runSession(S: State, letter: string, pain: Record<string, boolean> = {}) {
  S.draft = completeAll(buildSession(S, letter, programWeek(S)));
  S.draft.startedAt = Date.now();
  return saveSession(S, { minutes: 30, feel: 4, pain, note: '' }, '2026-12-01');
}

describe('données existantes', () => {
  beforeEach(() => localStorage.clear());

  it('utilise la même clé localStorage', () => {
    expect(KEY).toBe('kettlebell.v1');
  });

  it('migre une sauvegarde v1 vers v2 sans rien perdre', () => {
    const S = defaultState();
    runSession(S, 'A');
    const v1: any = JSON.parse(JSON.stringify(S));
    v1.v = 1; delete v1.sessions[0].sets;
    localStorage.setItem(KEY, JSON.stringify(v1));
    const m = loadState();
    expect(m.v).toBe(2);
    expect(m.sessions[0].sets).toEqual(sessionProgress(v1.sessions[0]));
    const { sets: _s, ...rest } = m.sessions[0];
    expect(rest).toEqual(v1.sessions[0]);
    expect(m.tracks).toEqual(v1.tracks);
    expect(m.settings).toEqual(v1.settings);
  });

  it('relit une sauvegarde v2 à l’identique', () => {
    const S = defaultState();
    runSession(S, 'A'); runSession(S, 'B');
    saveState(S);
    expect(loadState()).toEqual(JSON.parse(JSON.stringify(S)));
  });

  it('export puis import : aucune perte', () => {
    const S = defaultState();
    runSession(S, 'A');
    S.draft = buildSession(S, 'B', 1); S.draft.startedAt = 123; S.draft.skipped = ['main-1'];
    const exported = JSON.stringify(S, null, 2);
    expect(normalize(JSON.parse(exported))).toEqual(JSON.parse(exported));
  });

  it('reprend une séance en cours de l’ancienne version (sans skipped)', () => {
    const S = defaultState();
    const d = buildSession(S, 'A', 1); d.startedAt = 1;
    const old: any = { ...JSON.parse(JSON.stringify(S)), draft: d };
    const m = normalize(old);
    expect(focusUnit(m.draft)?.warmup).toBe(true);
  });
});

describe('parité avec la version vanilla', () => {
  it('séance A complète : 1 792 kg, 4 réussites 1/2', () => {
    const S = defaultState();
    const r = runSession(S, 'A');
    expect(r.record.volume).toBe(1792);
    expect(r.record.getups).toEqual({ G: 3, D: 3 });
    expect(r.changes.map(c => `${c.name}:${c.kind}`)).toEqual(['Deadlift:ok', 'Swing à deux mains:ok', 'Row unilatéral:ok', 'Planche latérale:ok']);
  });

  it('deux réussites de suite : deadlift et swing montent', () => {
    const S = defaultState();
    runSession(S, 'A');
    const r = runSession(S, 'B');
    expect(r.record.volume).toBe(1184);
    const up = r.changes.filter(c => c.kind === 'up').map(c => `${c.name} → ${c.text}`);
    expect(up).toEqual(['Deadlift → Niveau suivant : 4 x 8', 'Swing à deux mains → Niveau suivant : 6 x 8']);
    expect(nextLetter(S)).toBe('C');
  });

  it('gêne au dos : niveau gelé', () => {
    const S = defaultState();
    runSession(S, 'A'); runSession(S, 'B');
    const r = runSession(S, 'C', { dos: true });
    expect(r.changes.filter(c => c.kind === 'hold').map(c => c.name)).toEqual(['Deadlift', 'Swing à deux mains', 'Row unilatéral']);
  });

  it('press en échelle : gauche et droite alternés barreau par barreau', () => {
    const S = defaultState(); S.settings.weekOverride = 3;
    const sess = buildSession(S, 'B', 3);
    const press = unitSeq(sess).filter(u => u.it && u.it.ex === 'press').slice(0, 5)
      .map(u => `${u.it.side}${u.i! + 1}.${u.it.sets[u.i!].rungs[u.j!].t}`);
    expect(press).toEqual(['G1.1', 'D1.1', 'G1.2', 'D1.2', 'G2.1']);
  });

  it('exercice passé : sorti du parcours, niveau inchangé', () => {
    const S = defaultState();
    const d = buildSession(S, 'C', 1); d.startedAt = 1; d.skipped = [];
    const suit = allItems(d).find((it: any) => it.ex === 'suitcase');
    d.skipped.push(suit.key);
    expect(unitSeq(d).some(u => u.it === suit)).toBe(false);
  });
});

import { chronoPlan, heldFrom, applyChrono } from './chrono';
import { itemComplete } from './engine';

describe('chrono des exercices en durée', () => {
  const sidePlankSet = () => ({ t: 15, v: 15, d: false } as any);

  it('enchaîne décompte, côté gauche, « Change de côté » (5 s), côté droit', () => {
    const plan = chronoPlan({ name: 'Planche latérale', secs: 15, perSide: true });
    expect(plan.map(p => `${p.kind}:${p.secs}${p.side || ''}`)).toEqual(['prep:3', 'work:15G', 'switch:5', 'work:15D']);
    expect(plan[2].label).toBe('Change de côté');
  });

  it('série complète : les deux côtés tenus, série validée', () => {
    const plan = chronoPlan({ name: 'Planche latérale', secs: 15, perSide: true });
    const s = applyChrono(sidePlankSet(), heldFrom(plan, plan.length, 0), true);
    expect(s).toMatchObject({ d: true, v: 15, held: { G: 15, D: 15 } });
    expect(itemComplete({ kind: 'time', sets: [s] })).toBe(true);
  });

  it('pas validée tant que le côté droit n’est pas fait', () => {
    const plan = chronoPlan({ name: 'Planche latérale', secs: 15, perSide: true });
    const h = heldFrom(plan, 2, 1); // pendant « Change de côté »
    expect(h).toEqual({ G: 15, D: 0 });
    expect(applyChrono(sidePlankSet(), h, true).v).toBe(0);
  });

  it('arrêt anticipé côté droit : durée tenue enregistrée, série incomplète', () => {
    const plan = chronoPlan({ name: 'Planche latérale', secs: 15, perSide: true });
    const s = applyChrono(sidePlankSet(), heldFrom(plan, 3, 9.7), true);
    expect(s).toMatchObject({ d: true, v: 9, held: { G: 15, D: 9 } });
    expect(itemComplete({ kind: 'time', sets: [s] })).toBe(false);
  });

  it('arrêt anticipé sans côtés : 12 s sur 20', () => {
    const plan = chronoPlan({ name: 'Suitcase', secs: 20 });
    const s = applyChrono({ t: 20, v: 20, d: false }, heldFrom(plan, 1, 12.4), false);
    expect(s).toMatchObject({ d: true, v: 12 });
    expect(itemComplete({ kind: 'time', sets: [s] })).toBe(false);
  });

  it('progression : une série arrêtée tôt garde le niveau (série incomplète)', () => {
    const S = defaultState();
    S.draft = completeAll(buildSession(S, 'A', 1)); S.draft.startedAt = 1;
    const plank = allItems(S.draft).find((it: any) => it.ex === 'sideplank');
    const plan = chronoPlan({ name: plank.name, secs: plank.sets[0].t, perSide: true });
    applyChrono(plank.sets[1], heldFrom(plan, 3, 6), true);
    const r = saveSession(S, { minutes: 30, feel: 4, pain: {}, note: '' }, '2026-12-01');
    expect(r.changes.find(c => c.name === 'Planche latérale')).toMatchObject({ kind: 'hold', text: 'Séries incomplètes : même niveau.' });
    expect(r.changes.find(c => c.name === 'Deadlift')?.kind).toBe('ok');
  });
});
