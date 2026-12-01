// Minuteur plein écran (anneau Magic UI) : repos, chrono d'effort (décompte 3-2-1, côtés, pause au tap), EMOM.
// Réduit en barre pour le repos. Seul ce composant suit le minuteur.
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AnimatedCircularProgressBar } from '@/components/ui/animated-circular-progress-bar';
import { useTimer, stopTimer, userStop, togglePause, addTime, setMini } from '@/timer';
import { clock } from '@/engine/util';
import { BigButton, SPRING } from './kit';

export function TimerOverlay() {
  const t = useTimer();
  const reduce = useReducedMotion();
  const p = t.phase;
  const color = p?.kind === 'rest' ? 'var(--accent)' : p?.kind === 'switch' || p?.kind === 'prep' ? 'var(--c-test)' : 'var(--warn)';
  const chrono = t.chrono && p && p.kind !== 'rest';
  const stop = (e?: React.MouseEvent) => { e?.stopPropagation(); if (t.chrono) userStop(); else stopTimer(); };
  const buttons = !p ? null : p.kind === 'rest'
    ? <><BigButton size="xl" tone="sec" onClick={() => addTime(15)}>+15 s</BigButton><BigButton size="xl" tone="pri" onClick={() => stopTimer()}>Passer</BigButton></>
    : <BigButton size="xl" tone="sec" onClick={stop}>{p.kind === 'prep' ? 'Annuler' : 'Arrêter'}</BigButton>;
  const label = p?.kind === 'emom' ? `Minute ${t.idx + 1} / ${t.count}` : p?.label;
  const sub = p?.kind === 'rest' ? (t.next ? `Ensuite : ${t.next}` : '') : p?.sub || '';
  const secs = Math.ceil(t.left);

  return (
    <AnimatePresence>
      {t.running && p && !t.mini && (
        <motion.div
          key="full"
          role="dialog"
          aria-label={`Minuteur : ${label}`}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-background px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}
          onClick={chrono ? () => togglePause() : undefined}
        >
          <div className="flex w-full max-w-[420px] flex-col items-center gap-4">
            <p className="text-center text-[22px] font-extrabold">{label}</p>
            <AnimatedCircularProgressBar className="size-[min(78vw,330px)]" max={p.total} value={t.left}
              gaugePrimaryColor={color} gaugeSecondaryColor="var(--surface-3)" transitionMs={reduce ? 0 : 200}>
              {p.kind === 'prep' ? (
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={secs} className="num condensed text-[clamp(120px,40vw,170px)] leading-none font-extrabold"
                    initial={{ scale: 1.25, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} transition={SPRING} role="timer">{secs}</motion.span>
                </AnimatePresence>
              ) : (
                <span className="num condensed text-[clamp(72px,24vw,104px)] font-extrabold tracking-[-0.03em]" role="timer">{clock(t.left)}</span>
              )}
            </AnimatedCircularProgressBar>
            <p className="min-h-6 text-center text-[17px] font-semibold text-muted-foreground" aria-live="polite">
              {t.paused ? 'En pause · touche l’écran pour reprendre' : sub}
            </p>
            <div className="mt-1 grid w-full auto-cols-fr grid-flow-col gap-3" onClick={e => e.stopPropagation()}>{buttons}</div>
            {chrono
              ? <p className="text-[14px] text-muted-foreground">Touche l’écran pour mettre en pause</p>
              : <button className="min-h-12 px-5 text-[16px] font-bold text-muted-foreground underline underline-offset-4" onClick={() => setMini(true)}>Réduire</button>}
          </div>
        </motion.div>
      )}
      {t.running && p && t.mini && (
        <motion.div key="mini"
          className="fixed inset-x-0 bottom-0 z-[60] flex items-center gap-3 border-t border-border bg-s1 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]"
          initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={SPRING}>
          <button className="min-w-0 flex-1 text-left" onClick={() => setMini(false)} aria-label="Agrandir le minuteur">
            <span className="block truncate text-[14px] font-bold text-muted-foreground">{label}</span>
            <span className="num block text-[44px] leading-none font-extrabold" style={{ color }}>{clock(t.left)}</span>
          </button>
          <div className="flex w-[180px] gap-2">{buttons}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
