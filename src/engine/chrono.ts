/*
 * Chrono des exercices en durée (logique pure, testée) :
 * décompte 3-2-1, effort, transition « Change de côté » de 5 s pour les exercices par côté,
 * durée réellement tenue en cas d'arrêt anticipé, et enregistrement dans la série.
 * Une série n'est complète que si chaque côté a tenu la durée prévue (règle de progression inchangée :
 * itemComplete exige v >= t).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export type ChronoKind = 'prep' | 'work' | 'switch';
export type ChronoPhase = { kind: ChronoKind; secs: number; side?: 'G' | 'D'; label: string; sub?: string };
export type Held = { G?: number; D?: number; all?: number };

export function chronoPlan(o: { name: string; secs: number; perSide?: boolean; sets?: number; prep?: number; switchSecs?: number }): ChronoPhase[] {
  const prep = o.prep ?? 3, sw = o.switchSecs ?? 5, sets = Math.max(1, o.sets ?? 1);
  const out: ChronoPhase[] = [];
  if (prep > 0) out.push({ kind: 'prep', secs: prep, label: 'Prêt ?', sub: o.perSide ? `${o.name} · côté gauche` : o.name });
  for (let k = 0; k < sets; k++) {
    if (k > 0) out.push({ kind: 'switch', secs: sw, label: `Série ${k + 1} / ${sets}`, sub: 'Mets-toi en place' });
    if (o.perSide) {
      out.push({ kind: 'work', secs: o.secs, side: 'G', label: `${o.name} · côté gauche` });
      out.push({ kind: 'switch', secs: sw, label: 'Change de côté', sub: `${o.name} · côté droit` });
      out.push({ kind: 'work', secs: o.secs, side: 'D', label: `${o.name} · côté droit` });
    } else {
      out.push({ kind: 'work', secs: o.secs, label: sets > 1 ? `${o.name} · ${k + 1} / ${sets}` : o.name });
    }
  }
  return out;
}

/** Durée tenue (en secondes entières) d'après la phase en cours et le temps écoulé dans celle-ci. */
export function heldFrom(plan: ChronoPhase[], idx: number, elapsedInPhase: number): Held {
  const h: Held = {};
  plan.forEach((p, i) => {
    if (p.kind !== 'work') return;
    const key = p.side || 'all';
    const v = i < idx ? p.secs : i === idx ? Math.max(0, Math.min(p.secs, Math.floor(elapsedInPhase))) : 0;
    h[key] = Math.max(h[key] ?? 0, v);
  });
  return h;
}
export const heldTotal = (h: Held) => (h.all ?? 0) + (h.G ?? 0) + (h.D ?? 0);

/** Enregistre le résultat dans la série : durée tenue (la plus faible des deux côtés), détail par côté. */
export function applyChrono(s: any, h: Held, perSide: boolean) {
  if (perSide) {
    const G = h.G ?? 0, D = h.D ?? 0;
    s.held = { G, D };
    s.v = Math.min(G, D);
  } else {
    s.v = h.all ?? 0;
  }
  s.d = true;
  return s;
}
