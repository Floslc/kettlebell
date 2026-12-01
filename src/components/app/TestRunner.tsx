// Test chronométré plein écran (S&S, 100 swings, 10 get-ups) ou reps max (press).
import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'motion/react';
import { P } from '@/data';
import { clock } from '@/engine/util';
import { saveTest } from '@/engine/engine';
import { commit, setUI, toast, useApp } from '@/store';
import { signal } from '@/feedback';
import { BigButton, RollingNumber, SPRING } from './kit';

function Runner({ id, k }: { id: string; k: string | null }) {
  const t = P.tests[id];
  const [laps, setLaps] = useState<number[]>([]);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [reps, setReps] = useState({ G: 0, D: 0 });
  const [confirmClose, setConfirmClose] = useState(false);
  const warned = useRef(false);
  const part = t.parts?.[laps.length];
  const el = startAt ? (now - startAt) / 1000 : 0;

  // Le chrono ne tourne que pendant une partie (batterie).
  useEffect(() => {
    if (!startAt) return;
    const iv = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(iv);
  }, [startAt]);
  useEffect(() => {
    if (part && startAt && el > part.target && !warned.current) { warned.current = true; signal('phase'); }
  }, [el, part, startAt]);

  const close = () => setUI({ test: null });
  const go = () => {
    if (!startAt) { setStartAt(Date.now()); setNow(Date.now()); warned.current = false; signal('phase'); }
    else { setLaps(l => [...l, (Date.now() - startAt) / 1000]); setStartAt(null); signal('end'); }
  };
  const save = () => {
    commit(S => { saveTest(S, { id, k, laps, reps }); });
    setUI({ test: null }); toast('Test enregistré.');
  };
  const done = t.kind === 'chrono' && laps.length >= (t.parts?.length || 0);

  return (
    <div className="mx-auto flex min-h-full max-w-[640px] flex-col gap-3 px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="flex justify-end">
        <button className="min-h-12 rounded-2xl px-5 text-[17px] font-bold ring-2 ring-inset ring-edge"
          onClick={() => { if ((startAt || laps.length) && !confirmClose) { setConfirmClose(true); setTimeout(() => setConfirmClose(false), 4000); } else close(); }}>
          {confirmClose ? 'Fermer sans enregistrer ?' : 'Fermer'}
        </button>
      </div>
      <Dialog.Title className="text-[28px] font-extrabold tracking-[-0.02em]">{t.name}</Dialog.Title>
      <Dialog.Description className="text-[15px] text-muted-foreground">{t.desc}</Dialog.Description>

      {t.kind === 'maxreps' ? (
        <>
          {(['G', 'D'] as const).map(side => (
            <div key={side} className="mt-4">
              <p className="mb-2 text-[13px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">{side === 'G' ? 'Côté gauche' : 'Côté droit'}</p>
              <div className="flex items-center justify-center gap-4">
                <BigButton className="!w-16" onClick={() => setReps(r => ({ ...r, [side]: Math.max(0, r[side] - 1) }))} aria-label="Moins">−</BigButton>
                <RollingNumber value={reps[side]} className="condensed text-[72px] font-extrabold" />
                <BigButton className="!w-16" onClick={() => setReps(r => ({ ...r, [side]: r[side] + 1 }))} aria-label="Plus">+</BigButton>
              </div>
            </div>
          ))}
          <BigButton tone="pri" size="xl" className="mt-6" onClick={save}>Enregistrer</BigButton>
        </>
      ) : done ? (
        <>
          <div className="my-4 grid gap-2.5">
            {t.parts!.map((p, i) => (
              <motion.div key={i} className="grid rounded-2xl bg-s1 p-4" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING, delay: i * 0.08 }}>
                <span className="text-[15px] font-semibold">{p.label}</span>
                <b className={`num text-[48px] leading-tight font-extrabold ${laps[i] > p.target ? 'text-warn' : 'text-accent'}`}>{clock(laps[i])}</b>
                <small className="text-muted-foreground">objectif {clock(p.target)}</small>
              </motion.div>
            ))}
          </div>
          <BigButton tone="pri" size="xl" onClick={save}>Enregistrer</BigButton>
          <BigButton tone="ghost" onClick={() => setLaps([])}>Recommencer</BigButton>
        </>
      ) : part ? (
        <>
          <p className="mt-3 text-[24px] font-extrabold">{t.parts!.length > 1 ? `Partie ${laps.length + 1} / ${t.parts!.length} · ` : ''}{part.label}</p>
          <p className="font-bold text-warn">Objectif {clock(part.target)}</p>
          <div className={`num condensed my-6 text-center text-[min(34vw,160px)] leading-none font-extrabold tracking-[-0.03em] ${el > part.target ? 'text-destructive' : ''}`} role="timer">{clock(el)}</div>
          {laps.map((l, i) => <p key={i} className="text-[14px] text-muted-foreground">{t.parts![i].label} : {clock(l)}</p>)}
          <BigButton tone="pri" size="hero" className="mt-auto" onClick={go} autoFocus>{startAt ? 'Terminé' : 'Départ'}</BigButton>
        </>
      ) : null}
    </div>
  );
}

export function TestRunner() {
  const { ui } = useApp();
  return (
    <Dialog.Root open={!!ui.test} onOpenChange={o => { if (!o) setUI({ test: null }); }}>
      <AnimatePresence>
        {ui.test && (
          <Dialog.Portal forceMount>
            <Dialog.Content asChild forceMount onEscapeKeyDown={e => e.preventDefault()}>
              <motion.div className="fixed inset-0 z-[75] overflow-y-auto bg-background outline-none" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={SPRING}>
                <Runner id={ui.test.id} k={ui.test.k} />
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
