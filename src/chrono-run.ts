// Lanceur commun des chronos (exercices en durée, échauffement, respiration) : un seul comportement partout.
import { chronoPlan, heldFrom, heldTotal, type Held } from '@/engine/chrono';
import { startTimer } from './timer';
import { keepAwake } from './feedback';

export function runChrono(o: {
  name: string; secs: number; perSide?: boolean; sets?: number;
  onComplete: (held: Held) => void;
  /** Arrêt anticipé : durée tenue, ou null si rien n'a été fait (arrêt pendant le décompte). */
  onStop?: (held: Held | null) => void;
}) {
  const plan = chronoPlan({ name: o.name, secs: o.secs, perSide: o.perSide, sets: o.sets });
  void keepAwake(true); // l'écran reste allumé pendant le chrono
  startTimer(plan.map(p => ({ label: p.label, secs: p.secs, kind: p.kind, sub: p.sub })), {
    chrono: true,
    onDone: () => o.onComplete(heldFrom(plan, plan.length, 0)),
    onStop: (idx, elapsed) => { const h = heldFrom(plan, idx, elapsed); o.onStop?.(heldTotal(h) > 0 ? h : null); },
  });
}
