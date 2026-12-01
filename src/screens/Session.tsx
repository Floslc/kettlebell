/*
 * Aujourd'hui, en deux états.
 * AVANT : le plan de la séance et un bouton Commencer.
 * PENDANT (mode focus) : une seule unité à l'écran. Glisser vers la droite revient sur une série
 * déjà faite (pour corriger), vers la gauche ramène à la série en cours. « Passer » reste un bouton.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import confetti from 'canvas-confetti';
import { P, fiche } from '@/data';
import {
  allItems, estimateMin, focusUnit, itemDose, itemTouched, liveProgress, nextLetter, rxLabel, saveSession, sessionProgress,
  TS, trackName, unitDone, unitLabel, unitSeq, weekCounts, buySignals, nextWeight, type Unit,
} from '@/engine/engine';
import { clock, FEEL, iso, weekStart } from '@/engine/util';
import { accentOf, sessionLine, sessionName } from '@/engine/naming';
import { commit, currentSession, getS, setUI, started, toast, useApp } from '@/store';
import { startRest, startTimer, stopTimer } from '@/timer';
import { runChrono } from '@/chrono-run';
import { applyChrono } from '@/engine/chrono';
import { keepAwake, signal } from '@/feedback';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { SliderComfortable } from '@/components/ui/slider';
import { NumberTicker } from '@/components/ui/number-ticker';
import { BlurFade } from '@/components/ui/blur-fade';
import { BigButton, HoldButton, ProgressBar, RollingNumber, SPRING, Thumb, Toggle } from '@/components/app/kit';
import DepthCarousel from '@/components/reactbits/DepthCarousel';
import { Ambient } from '@/components/app/Ambient';

const nextLabel = () => unitLabel(focusUnit(getS().draft));
const openSheet = (ex: string) => setUI({ sheet: ex });

/* ---------- Encadrés : propositions et palier suivant ---------- */
export function Notices() {
  const { S } = useApp();
  const w = S.settings.kbWeight;
  const buys = buySignals(S).filter(b => !S.dismissed[`${b.id}@${w}`]);
  return (
    <>
      {S.proposals.map((p, i) => {
        const tr = P.tracks[p.track]; if (!tr) return null;
        const ts = TS(S, p.track), to = Math.max(0, ts.level - 1);
        return (
          <div key={p.track} className="my-3 rounded-2xl border border-warn/35 bg-warn/8 p-4">
            <p className="text-[15px]"><b>{trackName(p.track)}</b> : {p.reason}. Redescendre de {rxLabel(tr.levels[ts.level])} à {rxLabel(tr.levels[to])} ?</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <BigButton size="md" tone="pri" onClick={() => commit(S => { Object.assign(TS(S, p.track), { level: Math.max(0, TS(S, p.track).level - 1), streak: 0, fails: 0, painStreak: 0, since: iso(), capped: false }); S.proposals.splice(i, 1); })}>Redescendre</BigButton>
              <BigButton size="md" onClick={() => commit(S => { Object.assign(TS(S, p.track), { fails: 0, painStreak: 0, since: iso() }); S.proposals.splice(i, 1); })}>Garder</BigButton>
            </div>
          </div>
        );
      })}
      {buys.map(b => (
        <div key={b.id} className="my-3 rounded-2xl border border-accent/30 bg-accent/6 p-4">
          <p className="text-[13px] font-extrabold tracking-[0.08em] text-accent uppercase">Palier suivant : {nextWeight(S)} kg</p>
          <p className="mt-1 text-[15px]">{b.text}</p>
          <BigButton size="md" className="mt-3" onClick={() => commit(S => { S.dismissed[`${b.id}@${w}`] = true; })}>Compris</BigButton>
        </div>
      ))}
    </>
  );
}

/* ---------- Choix de la séance et plan (panneau ouvert depuis l'accueil) ---------- */
export function SessionPlan() {
  const { S, ui } = useApp();
  const sess = currentSession();
  const letters = [...P.rotation, 'R'];
  const next = nextLetter(S);
  const warm = sess.blocks.find((b: any) => b.id === 'warmup');
  const rows: [string, string][] = [];
  if (warm?.items.length) rows.push(['Échauffement', `${warm.items.length} mouvements`]);
  for (const b of sess.blocks) if (b.id !== 'warmup') for (const it of b.items) rows.push([it.name, itemDose(it)]);
  return (
    <div>
      <div className="mb-3 grid gap-2" role="radiogroup" aria-label="Accent de la séance">
        {letters.map(L => {
          const on = L === sess.letter;
          return (
            <motion.button key={L} role="radio" aria-checked={on} whileTap={{ scale: 0.97 }} transition={SPRING} onClick={() => setUI({ letter: L })}
              className={`flex min-h-14 items-center justify-between gap-3 rounded-2xl px-4 text-left text-[17px] font-bold ring-2 ring-inset ${on ? 'bg-accent text-ink ring-accent' : 'bg-s2 ring-transparent'}`}>
              <span className="first-letter:uppercase">{accentOf(L, sess.phase)}</span>
              {L === next && <span className={`text-[13px] font-semibold ${on ? 'text-ink/70' : 'text-muted-foreground'}`}>prévue</span>}
            </motion.button>
          );
        })}
      </div>
      <p className="mb-1 text-[15px] text-muted-foreground">Environ {estimateMin(sess)} min · semaine {sess.week}</p>
      <ul key={sess.letter + ui.letter}>
        {rows.map(([name, dose], i) => (
          <BlurFade key={name + i} delay={0.03 * i} duration={0.3} blur="4px" offset={8}>
            <li className="flex items-baseline justify-between gap-3 border-b border-border py-[14px] text-[18px] font-bold">
              <span>{name}</span><span className="num shrink-0 text-[16px] font-semibold text-muted-foreground">{dose}</span>
            </li>
          </BlurFade>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Mode focus : cartes ---------- */
function Elapsed({ since }: { since: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    let iv: ReturnType<typeof setInterval> | undefined;
    const run = () => { clearInterval(iv); if (document.visibilityState === 'visible') iv = setInterval(() => tick(x => x + 1), 1000); };
    run(); document.addEventListener('visibilitychange', run);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', run); };
  }, []);
  return <span className="num text-[15px] font-bold text-muted-foreground">{clock((Date.now() - since) / 1000)}</span>;
}

// Dosage chronométré (« 2 x 20 s », « 30 s », « 2 min ») : le bouton lance un décompte.
export function parseTimed(label: string) {
  const m = String(label || '').trim().match(/^(?:(\d+)\s*x\s*)?(\d+)\s*(s|min)$/i);
  if (!m) return null;
  return { sets: +(m[1] || 1), secs: +m[2] * (m[3].toLowerCase() === 'min' ? 60 : 1), text: `${m[2]} ${m[3]}` };
}

function WarmCard({ it, active }: { it: any; active: boolean }) {
  const f = fiche(it.ex), imgs = f?.images || [];
  const reduce = useReducedMotion();
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!active || reduce || imgs.length < 2) { setK(0); return; }
    const iv = setInterval(() => setK(x => (x + 1) % imgs.length), 1400);
    return () => clearInterval(iv);
  }, [active, reduce, imgs.length]);
  return (
    <div className="flex h-full flex-col">
      <div className="relative aspect-square w-full shrink-0 bg-[#dcecf6]">
        {imgs.map((src, j) => <img key={src} src={src} alt="" draggable={false} className="absolute inset-0 size-full object-cover transition-opacity duration-300" style={{ opacity: j === k ? 1 : 0 }} />)}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-[24px] leading-[1.1] font-extrabold tracking-[-0.02em]">{it.name}</h2>
          {it.done && <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-ink" aria-label="Fait"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>}
        </div>
        <p className="num text-[18px] font-bold text-accent">{it.label}</p>
        {f?.cues?.[0] && <p className="mt-auto text-[16px] font-semibold text-muted-foreground">{f.cues[0]}</p>}
      </div>
    </div>
  );
}

// Échauffement en carrousel de profondeur (React Bits) : une carte par mouvement.
function WarmupCarousel({ items, onDone }: { items: any[]; onDone: () => void }) {
  const [idx, setIdx] = useState(() => Math.max(0, items.findIndex(it => !it.done)));
  const it = items[idx];
  const timed = parseTimed(it.label);
  const advance = () => { if (idx < items.length - 1) setIdx(idx + 1); else onDone(); };
  const done = () => { commit(() => { it.done = true; }); advance(); };
  const launch = () => {
    if (!timed) return;
    runChrono({ name: it.name, secs: timed.secs, sets: timed.sets, onComplete: done, onStop: h => { if (h) done(); } });
  };
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-[30px] leading-[1.08] font-extrabold tracking-[-0.02em]">Échauffement</h1>
        <span className="num text-[18px] font-bold text-muted-foreground" aria-live="polite">{idx + 1}/{items.length}</span>
      </div>
      <div className="relative -mx-4 mt-1 h-[min(60dvh,470px)] min-h-[400px] overflow-x-clip">
        <DepthCarousel count={items.length} index={idx} onIndexChange={setIdx} label="Mouvements d’échauffement"
          renderCard={(i, active) => <WarmCard it={items[i]} active={active} />}
          cardWidth={290} cardHeight={420} radius={28} depth={140} spread={38} visibleCards={3} falloff={0.26} blur={0} duration={380} />
      </div>
      <button className="mx-auto min-h-11 px-3 text-[15px] font-bold text-muted-foreground underline underline-offset-4" onClick={onDone}>Passer l’échauffement</button>
      <BottomAction><BigButton tone="pri" size="hero" onClick={timed ? launch : done}>{timed ? `Lancer ${timed.text}` : 'Fait'}</BigButton></BottomAction>
    </div>
  );
}

function BottomAction({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-background from-75% to-transparent px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">
      <div className="mx-auto max-w-[608px]">{children}</div>
    </div>
  );
}

function Stepper({ onMinus, onPlus, children }: { onMinus: () => void; onPlus: () => void; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <BigButton className="!size-16 !min-h-0 !p-0 text-[36px] font-medium" onClick={onMinus} aria-label="Moins">−</BigButton>
      {children}
      <BigButton className="!size-16 !min-h-0 !p-0 text-[36px] font-medium" onClick={onPlus} aria-label="Plus">+</BigButton>
    </div>
  );
}

function UnitCard({ u, past, onValidate, onBackToCurrent }: { u: Unit; past: boolean; onValidate: () => void; onBackToCurrent: () => void }) {
  const it = u.it, rx = it.rx || {};
  const img = it.ex ? fiche(it.ex)?.images?.[0] : undefined;
  const head = (sub: string) => (
    <div className="flex items-center gap-3.5">
      {it.ex && (
        <button onClick={() => openSheet(it.ex)} aria-label={`Voir la fiche : ${it.name}`} className="shrink-0 rounded-2xl">
          <Thumb id={it.ex} src={img} />
        </button>
      )}
      <div className="min-w-0">
        <h1 className="text-[30px] leading-[1.08] font-extrabold tracking-[-0.02em]">{it.name}</h1>
        <p className="mt-1.5 text-[20px] font-bold text-accent">{sub}{past && <span className="ml-2 rounded-lg bg-accent px-2 py-0.5 align-middle text-[13px] text-ink">Validée</span>}</p>
      </div>
    </div>
  );
  const action = (label: string) => (
    <BottomAction>
      {past
        ? <BigButton tone="sec" size="hero" onClick={onBackToCurrent}>Revenir à la série en cours</BigButton>
        : <BigButton tone="pri" size="hero" onClick={onValidate}>{label}</BigButton>}
    </BottomAction>
  );
  const big = (node: React.ReactNode, unit: string, extra?: React.ReactNode) => (
    <>
      <div className="mt-auto">{node}</div>
      <p className="mt-3 text-center text-[20px] font-bold text-muted-foreground">{unit}</p>
      {extra}
      <div className="mb-auto" />
    </>
  );
  const num = (v: number, low = false) => <RollingNumber value={v} className={`condensed text-[clamp(120px,40vw,176px)] font-extrabold tracking-[-0.03em] ${low ? 'text-warn' : ''}`} />;

  if (it.kind === 'test') {
    return <div className="flex flex-1 flex-col">{head('Test chronométré')}<div className="flex-1" />{action('Lancer le test')}</div>;
  }
  if (it.kind === 'simple') {
    const timed = parseTimed(it.label);
    return (
      <div className="flex flex-1 flex-col">
        {head(it.label)}
        {img && <img src={img} alt="" className="mx-auto mt-6 aspect-square w-full max-w-[340px] rounded-[28px] bg-s1 object-cover" />}
        <div className="flex-1" />
        {past ? action('Fait') : (
          <BottomAction>
            <BigButton tone="pri" size="hero" onClick={timed ? () => runChrono({ name: it.name, secs: timed.secs, sets: timed.sets, onComplete: () => onValidate(), onStop: h => { if (h) onValidate(); } }) : onValidate}>{timed ? `Lancer ${timed.text}` : 'Fait'}</BigButton>
          </BottomAction>
        )}
      </div>
    );
  }
  if (it.kind === 'emom') {
    return <div className="flex flex-1 flex-col">{head(`EMOM ${rx.minutes} min`)}{big(<div className="text-center">{num(rx.reps)}</div>, 'reps au début de chaque minute')}{action('Lancer l’EMOM')}</div>;
  }
  if (it.kind === 'ladder') {
    const lad = it.sets[u.i!], r = lad.rungs[u.j!];
    return (
      <div className="flex flex-1 flex-col">
        {head(`Échelle ${u.i! + 1}/${it.sets.length}`)}
        {big(<div className="text-center">{num(r.t)}</div>, r.t > 1 ? 'reps' : 'rep',
          <div className="mt-5 flex justify-center gap-2" aria-label="Barreaux de l’échelle">
            {lad.rungs.map((x: any, j: number) => (
              <span key={j} className={`num grid size-11 place-items-center rounded-xl text-[17px] font-extrabold ${x.d ? 'bg-accent text-ink' : 'bg-s2 text-muted-foreground'} ${j === u.j ? 'ring-2 ring-inset ring-foreground' : ''}`}>{x.t}</span>
            ))}
          </div>)}
        {action('Valider')}
      </div>
    );
  }
  const s = it.sets[u.i!], time = it.kind === 'time';
  const change = (dlt: number) => commit(() => { s.v = Math.max(time ? 5 : 0, s.v + (time ? 5 : 1) * dlt); });
  const shown = time ? (
    <span className="inline-flex items-baseline">{num(s.v, s.v < s.t)}<span className="condensed ml-1 text-[clamp(44px,14vw,64px)] font-extrabold text-muted-foreground">s</span></span>
  ) : num(s.v, s.v < s.t);
  const sub = time
    ? (past && s.held ? `tenu : gauche ${s.held.G} s, droit ${s.held.D} s` : rx.perSide ? 'par côté, gauche puis droit' : 'durée cible')
    : `reps${rx.perSide ? ' par côté' : ''}`;
  return (
    <div className="flex flex-1 flex-col">
      {head(`Série ${u.i! + 1}/${it.sets.length}`)}
      {big(<Stepper onMinus={() => change(-1)} onPlus={() => change(1)}>{shown}</Stepper>, sub)}
      {action(time ? `Lancer ${s.v} s` : 'Valider')}
    </div>
  );
}

/* ---------- Mode focus ---------- */
function Focus() {
  const { S, ui } = useApp();
  const d = S.draft;
  const reduce = useReducedMotion();
  const seq = unitSeq(d);
  const curIdx = seq.findIndex(u => !unitDone(d, u));
  const viewIdx = Math.max(0, curIdx - ui.back);
  const u = seq[viewIdx];
  const past = viewIdx < curIdx;
  const prevIdx = useRef(viewIdx);
  const dir = viewIdx >= prevIdx.current ? 1 : -1;
  useEffect(() => { prevIdx.current = viewIdx; }, [viewIdx]);
  const { done, total } = liveProgress(d);
  const key = u.warmup ? 'warmup' : `${u.it.key}-${u.i ?? ''}-${u.j ?? ''}`;

  const validate = () => {
    if (u.warmup) return;
    const it = u.it, rx = it.rx || {};
    if (it.kind === 'simple') { commit(() => { it.done = true; }); return; }
    if (it.kind === 'test') { setUI({ test: { id: it.test, k: it.key } }); return; }
    if (it.kind === 'time') {
      const s = it.sets[u.i!];
      const record = (h: any) => {
        commit(() => { applyChrono(s, h, !!rx.perSide); });
        if (rx.rest > 0 && focusUnit(getS().draft)) startRest(rx.rest, nextLabel);
      };
      runChrono({ name: it.name, secs: s.v, perSide: !!rx.perSide, onComplete: record, onStop: h => { if (h) record(h); } });
      return;
    }
    if (it.kind === 'emom') {
      const n = it.sets.length;
      startTimer(it.sets.map((_: any, i: number) => ({ label: `Minute ${i + 1} / ${n}`, sub: `${rx.reps} reps · ${it.name}`, secs: 60, kind: 'emom' as const })),
        { onPhaseEnd: i => commit(() => { it.sets[i].d = true; }) });
      signal('phase');
      return;
    }
    if (it.kind === 'ladder') {
      commit(() => { it.sets[u.i!].rungs[u.j!].d = true; });
      const lad = (x: any) => !x || !x.sets[u.i!] || x.sets[u.i!].rungs.every((r: any) => r.d);
      if (lad(it) && lad(u.mate) && rx.rest > 0 && focusUnit(getS().draft)) startRest(rx.rest, nextLabel);
      return;
    }
    commit(() => { it.sets[u.i!].d = true; });
    if (rx.rest > 0 && focusUnit(getS().draft)) startRest(rx.rest, nextLabel);
  };
  const skip = () => {
    if (u.warmup || past) return;
    commit(() => { d.skipped = [...(d.skipped || []), u.it.key]; });
    toast(`${u.it.name} passé : son niveau ne bouge pas.`);
  };

  return (
    <div className="flex min-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-136px)] flex-col">
      <div className="sticky top-0 z-20 -mx-4 -mt-[calc(env(safe-area-inset-top)+16px)] bg-background px-4 pt-[calc(env(safe-area-inset-top)+8px)]">
        <ProgressBar value={done} max={total} label="Avancement de la séance" />
        <div className="flex min-h-12 items-center justify-between">
          <button className="min-h-11 px-1 text-[16px] font-bold text-muted-foreground" onClick={() => setUI({ quit: true })}>Quitter</button>
          <Elapsed since={d.startedAt} />
          <button className={`min-h-11 px-1 text-[16px] font-bold text-muted-foreground ${u.warmup || past ? 'invisible' : ''}`} onClick={skip} aria-label="Passer cet exercice">Passer</button>
        </div>
      </div>
      <div className="relative flex flex-1 flex-col pt-2.5">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={key}
            custom={dir}
            className="flex flex-1 flex-col"
            variants={{
              enter: (k: number) => ({ x: reduce ? 0 : 60 * k, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (k: number) => ({ x: reduce ? 0 : -60 * k, opacity: 0 }),
            }}
            initial="enter" animate="center" exit="exit"
            transition={{ x: SPRING, opacity: { duration: 0.16 } }}
            drag={reduce || u.warmup ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onDragEnd={(_, info) => {
              if (info.offset.x > 80 && viewIdx > 0) setUI(x => ({ back: Math.min(curIdx, x.back + 1) }));
              else if (info.offset.x < -80 && ui.back > 0) setUI(x => ({ back: Math.max(0, x.back - 1) }));
            }}
          >
            {u.warmup
              ? <WarmupCarousel items={u.items!} onDone={() => commit(() => { d.warmupDone = true; })} />
              : <UnitCard u={u} past={past} onValidate={validate} onBackToCurrent={() => setUI({ back: 0 })} />}
          </motion.div>
        </AnimatePresence>
      </div>
      <Dialog open={ui.quit} onOpenChange={o => setUI({ quit: o })}>
        <DialogContent showCloseButton={false} className="w-[calc(100%-32px)] bg-s1 p-4">
          <DialogTitle className="mb-3 text-[20px] font-extrabold">Quitter la séance</DialogTitle>
          <div className="grid gap-2.5">
            <BigButton onClick={() => setUI({ quit: false })}>Reprendre</BigButton>
            <BigButton onClick={() => { stopTimer(); setUI({ quit: false, session: false, tab: 'home' }); window.scrollTo(0, 0); }}>Pause, retour à l’accueil</BigButton>
            <BigButton onClick={() => { commit(() => { d.ended = true; }); stopTimer(); setUI({ quit: false }); window.scrollTo(0, 0); }}>Terminer maintenant</BigButton>
            <HoldButton label="Abandonner la séance" onConfirm={() => { commit(S => { S.draft = null; }); stopTimer(); void keepAwake(false); setUI({ quit: false, letter: null, form: null, back: 0, session: false, tab: 'home' }); toast('Séance abandonnée.'); }} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ---------- Fin de séance ---------- */
function End() {
  const { S, ui } = useApp();
  const d = S.draft;
  const form = ui.form || { minutes: Math.max(1, Math.round((Date.now() - (d.startedAt || Date.now())) / 60000)), feel: null, pain: {}, note: '' };
  useEffect(() => { if (!ui.form) setUI({ form }); });
  const setForm = (p: Partial<typeof form>) => setUI({ form: { ...form, ...p } });
  const tracked = allItems(d).filter(it => it.track && itemTouched(it));
  const { done, total } = sessionProgress(d);
  const left = focusUnit({ ...d, ended: false });
  const save = () => {
    if (!form.feel) { toast('Choisis ton ressenti de 1 à 5.'); return; }
    let summary: any;
    commit(S => { summary = saveSession(S, { minutes: form.minutes, feel: form.feel!, pain: form.pain, note: form.note }); });
    stopTimer(); void keepAwake(false);
    setUI({ summary, form: null, letter: null, quit: false, back: 0 });
    window.scrollTo(0, 0);
  };
  return (
    <div className="pb-6">
      <header className="mb-4">
        <h1 className="text-[42px] leading-[1.02] font-extrabold tracking-[-0.025em]">Séance terminée</h1>
        <p className="mt-1.5 text-[16px] text-muted-foreground">{form.minutes} min · {done}/{total} cochées</p>
      </header>
      <Field label="Ressenti">
        <div className="grid grid-cols-5 gap-1.5">
          {FEEL.map((f, i) => (
            <motion.button key={f} whileTap={{ scale: 0.94 }} transition={SPRING} aria-pressed={form.feel === i + 1} onClick={() => setForm({ feel: i + 1 })}
              className={`flex h-[76px] flex-col items-center justify-center rounded-2xl ring-2 ring-inset ${form.feel === i + 1 ? 'bg-accent text-ink ring-accent' : 'ring-edge'}`}>
              <span className="num text-[28px] leading-none font-extrabold">{i + 1}</span>
              <small className={`mt-1 text-[11px] ${form.feel === i + 1 ? 'text-ink' : 'text-muted-foreground'}`}>{f}</small>
            </motion.button>
          ))}
        </div>
      </Field>
      <Field label="Gêne">
        <div className="flex flex-wrap gap-2">
          {P.painZones.map(z => <Toggle key={z.id} on={!!form.pain[z.id]} bad onClick={() => setForm({ pain: { ...form.pain, [z.id]: !form.pain[z.id] } })}>{z.label}</Toggle>)}
        </div>
      </Field>
      {tracked.length > 0 && (
        <Field label="Technique propre">
          {tracked.map(it => (
            <div key={it.key} className="flex items-center justify-between gap-3 border-b border-border py-1.5">
              <span>{it.name}</span>
              <Toggle on bad={!it.techOk} className="min-w-[76px]" aria-label={`Technique propre : ${it.name}`} aria-pressed={it.techOk} onClick={() => commit(() => { it.techOk = !it.techOk; })}>{it.techOk ? 'Oui' : 'Non'}</Toggle>
            </div>
          ))}
        </Field>
      )}
      <Accordion type="single" collapsible className="mt-2 border-t border-border">
        <AccordionItem value="more">
          <AccordionTrigger className="min-h-14 text-[16px] font-bold text-muted-foreground">Durée et note</AccordionTrigger>
          <AccordionContent>
            <div className="grid gap-4 pb-3">
              <SliderComfortable label="Durée" value={form.minutes} min={5} max={120} step={1} variant="scrubber" formatValue={v => `${v} min`} onChange={v => setForm({ minutes: v })} className="h-14" />
              <label className="grid gap-2 text-[13px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">Note
                <textarea rows={3} value={form.note} onChange={e => setForm({ note: e.target.value })} placeholder="Sensations, douleur..."
                  className="rounded-xl bg-s1 p-3.5 text-[17px] font-normal tracking-normal text-foreground normal-case ring-2 ring-inset ring-edge caret-accent" />
              </label>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      {left && <button className="mx-auto mt-2 block min-h-11 text-[16px] font-bold text-muted-foreground underline underline-offset-4" onClick={() => commit(() => { d.ended = false; })}>Reprendre la séance</button>}
      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+12px)] z-10 mt-6"><BigButton tone="pri" size="xl" onClick={save}>Enregistrer</BigButton></div>
    </div>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="my-5"><p className="mb-2.5 text-[13px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">{label}</p>{children}</div>;
}

/* ---------- Récap ---------- */
function Recap() {
  const { S, ui } = useApp();
  const { record, changes, unlocked, buys } = ui.summary!;
  const order = { up: 0, cap: 1, ok: 2, hold: 3 } as const;
  const sorted = changes.slice().sort((a, b) => order[a.kind] - order[b.kind]);
  const sets = record.sets || sessionProgress(record);
  const min = Math.max(1, Math.round(record.durationSec / 60));
  const ups = changes.filter(c => c.kind === 'up' || c.kind === 'cap').length;
  const weekDone = record.letter !== 'R' && (weekCounts(S)[weekStart(record.date)] || 0) === P.sessionsPerWeek;
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current || !(ups || weekDone)) return;
    fired.current = true;
    void confetti({ particleCount: 90, spread: 75, startVelocity: 42, origin: { y: 0.35 }, colors: ['#d6ff3d', '#f3f4f5', '#ffb23d'], disableForReducedMotion: true, scalar: 0.9 });
  }, [ups, weekDone]);
  const tag = { up: 'Monte', cap: 'Plafond', ok: 'Réussi', hold: 'Maintenu' };
  const stats: [number, string, string?][] = [[min, `minute${min > 1 ? 's' : ''}`], [sets.done, 'cochées', `/${sets.total}`], [Math.round(record.volume), 'soulevés', ' kg'], [record.getups.G, 'get-ups / côté']];
  return (
    <div className="relative pb-6">
      <Ambient height={380} />
      <div className="relative z-10">
      <header className="mb-4">
        <p className="text-[13px] font-bold tracking-[0.08em] text-muted-foreground uppercase">Séance enregistrée</p>
        <h1 className="mt-1.5 text-[42px] leading-[1.02] font-extrabold tracking-[-0.025em]">{sessionName(record.date)}</h1>
        <p className="mt-1.5 text-[16px] text-muted-foreground">{sessionLine(record)}{ups ? ` · ${ups} progression${ups > 1 ? 's' : ''}` : ''}{weekDone ? ' · semaine tenue' : ''}</p>
      </header>
      <div className="grid grid-cols-2 gap-2.5">
        {stats.map(([v, l, suf], i) => (
          <BlurFade key={l} delay={0.05 * i} duration={0.3} blur="4px">
            <div className="grid gap-1 rounded-2xl bg-s1 p-4">
              <b className={`num text-[40px] leading-none font-extrabold tracking-[-0.02em] ${i === 0 ? 'text-accent' : ''}`}><NumberTicker value={v} />{suf && <small className="text-[18px] font-bold text-muted-foreground">{suf}</small>}</b>
              <span className="text-[14px] font-semibold text-muted-foreground">{l}</span>
            </div>
          </BlurFade>
        ))}
      </div>
      {unlocked.map((u, i) => <BlurFade key={u} delay={0.3 + i * 0.06}><div className="mt-3 rounded-2xl border border-accent/30 bg-accent/6 p-4"><p className="text-[13px] font-extrabold tracking-[0.08em] text-accent uppercase">Débloqué</p><p className="mt-1">{u}</p></div></BlurFade>)}
      {buys.map((b, i) => <BlurFade key={b.id} delay={0.3 + i * 0.06}><div className="mt-3 rounded-2xl border border-accent/30 bg-accent/6 p-4"><p className="text-[13px] font-extrabold tracking-[0.08em] text-accent uppercase">Palier suivant : {nextWeight(S)} kg</p><p className="mt-1">{b.text}</p></div></BlurFade>)}
      {sorted.length > 0
        ? <section><h2 className="mt-8 mb-1 border-b-2 border-foreground pb-2 text-[14px] font-extrabold tracking-[0.08em] uppercase">Progression</h2>
          {sorted.map((c, i) => (
            <BlurFade key={c.name + i} delay={0.32 + i * 0.06} duration={0.3} blur="4px">
              <div className="flex gap-3 border-b border-border py-3">
                <span className={`h-fit w-[76px] shrink-0 rounded-lg py-1.5 text-center text-[12px] font-extrabold tracking-[0.05em] uppercase ${c.kind === 'up' || c.kind === 'cap' ? 'bg-accent text-ink' : c.kind === 'hold' ? 'bg-s2 text-warn' : 'bg-s2 text-foreground'}`}>{tag[c.kind]}</span>
                <div><strong>{c.name}</strong><p className="mt-0.5 text-[15px] text-muted-foreground">{c.text}</p></div>
              </div>
            </BlurFade>
          ))}</section>
        : <p className="mt-4 text-muted-foreground">Séance sans progression : récupération ou exercices fixes.</p>}
      <div className="mt-6"><BigButton tone="pri" size="xl" onClick={() => { setUI({ summary: null, session: false, tab: 'home' }); window.scrollTo(0, 0); }}>Terminé</BigButton></div>
      </div>
    </div>
  );
}

export function Session() {
  const { S, ui } = useApp();
  useEffect(() => { if (started()) void keepAwake(true); }, []);
  if (ui.summary) return <Recap />;
  if (!started()) return null;
  return focusUnit(S.draft) ? <Focus /> : <End />;
}
