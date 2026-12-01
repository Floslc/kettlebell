/*
 * Accueil (écran d'ouverture), de haut en bas :
 * widgets date et programme, bouton Démarrer / Reprendre, carte des semaines,
 * calendrier en vue semaine dépliable en mois, volume par semaine.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronLeft, ChevronRight, Moon, X } from 'lucide-react';
import { P } from '@/data';
import { estimateMin, mainSessions, phaseFor, programWeek, weekCounts, weekStreak } from '@/engine/engine';
import { DAYS, DAY_ORDER, DAY_SHORT, MONTHS, addDays, clock, iso, longDate, pad, shortDate, weekStart } from '@/engine/util';
import { currentSession, setUI, startSession, started, useApp } from '@/store';
import { keepAwake } from '@/feedback';
import { NumberTicker } from '@/components/ui/number-ticker';
import { ShineBorder } from '@/components/ui/shine-border';
import { BlurFade } from '@/components/ui/blur-fade';
import { Accordion } from '@/components/ui/accordion';
import { BigButton, SOFT, SectionTitle } from '@/components/app/kit';
import { SessionCard } from '@/components/app/HistoryParts';
import { Notices, SessionPlan } from './Session';

const letterName = (L: string) => (L === 'R' ? 'la récup' : `la séance ${L}`);

/* ---------- Widgets du haut (façon widgets iOS) ---------- */
function DateWidget({ onOpen }: { onOpen: () => void }) {
  const { S } = useApp();
  const now = new Date();
  const run = started();
  const sess = run ? S.draft : currentSession();
  const label = sess.letter === 'R' ? 'Récup' : `Séance ${sess.letter}`;
  const sub = run ? `en cours · ${clock((Date.now() - S.draft.startedAt) / 1000)}` : `${estimateMin(sess)} min`;
  return (
    <motion.button onClick={onOpen} whileTap={{ scale: 0.97 }} transition={SOFT} aria-label={`${longDate(iso())}. ${run ? `Séance en cours : ${label}. Reprendre` : `Prochaine séance : ${label}, ${sub}. Choisir une autre séance`}`}
      className="flex aspect-square flex-col rounded-[22px] bg-s1 p-4 text-left">
      <span className="text-[13px] font-extrabold tracking-[0.06em] text-accent uppercase">{DAYS[now.getDay()]}</span>
      <span className="num -mt-0.5 text-[64px] leading-none font-extrabold tracking-[-0.03em]">{now.getDate()}</span>
      <span className="mt-auto flex items-stretch gap-2">
        <span className="w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block truncate text-[15px] leading-tight font-bold">{label}</span>
          <span className="block truncate text-[13px] leading-tight text-muted-foreground">{sub}</span>
        </span>
      </span>
    </motion.button>
  );
}
function ProgramWidget() {
  const { S } = useApp();
  const w = programWeek(S), ph = phaseFor(w);
  return (
    <div className="flex aspect-square flex-col rounded-[22px] bg-s1 p-4">
      <span className="text-[13px] font-extrabold tracking-[0.06em] text-muted-foreground uppercase">Programme</span>
      <span className="mt-auto text-[14px] font-semibold text-muted-foreground">Semaine</span>
      <span className="num text-[48px] leading-none font-extrabold tracking-[-0.03em]">{w}<small className="text-[20px] text-muted-foreground">/{P.totalWeeks}</small></span>
      <span className="mt-1 truncate text-[14px] font-bold text-accent">{ph.name}</span>
    </div>
  );
}

/* ---------- Carte des semaines tenues (inchangée) ---------- */
function WeeksCard() {
  const { S } = useApp();
  const counts = weekCounts(S), wk = counts[weekStart(iso())] || 0, streak = weekStreak(S);
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(weekStart(iso()), -7 * (7 - i)));
  return (
    <div className="relative overflow-hidden rounded-2xl bg-s1 p-4">
      {streak > 0 && <ShineBorder borderWidth={2} duration={10} shineColor={['#d6ff3d', '#ffb23d']} />}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="num text-[56px] leading-none font-extrabold tracking-[-0.03em] text-accent"><NumberTicker value={streak} /></p>
          <p className="mt-1.5 text-[15px] font-semibold text-muted-foreground">semaine{streak > 1 ? 's' : ''} tenue{streak > 1 ? 's' : ''} d'affilée</p>
        </div>
        <div className="text-right">
          <p className="num text-[32px] leading-none font-extrabold"><NumberTicker value={wk} /><small className="text-[18px] text-muted-foreground">/{P.sessionsPerWeek}</small></p>
          <p className="mt-1.5 text-[14px] text-muted-foreground">cette semaine</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-8 gap-1.5" aria-label="8 dernières semaines">
        {weeks.map((w, i) => {
          const c = counts[w] || 0, ok = c >= P.sessionsPerWeek;
          return (
            <div key={w} className="grid gap-1">
              <div className="flex h-10 flex-col-reverse gap-0.5">
                {Array.from({ length: P.sessionsPerWeek }, (_, k) => (
                  <motion.span key={k} className={`flex-1 rounded-[3px] ${k < c ? (ok ? 'bg-accent' : 'bg-foreground/70') : 'bg-s3'}`}
                    initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: i * 0.04 + k * 0.03, type: 'spring', stiffness: 400, damping: 28 }} style={{ originY: 1 }} />
                ))}
              </div>
              <span className="text-center text-[11px] text-muted-foreground">{shortDate(w)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Calendrier : la semaine sur une ligne, dépliable en mois ---------- */
function DayCell({ k, n, byDate, sel, onPick }: { k: string; n: number; byDate: Record<string, any[]>; sel: string | null; onPick: (k: string) => void }) {
  const ss = byDate[k] || [];
  const has = ss.some(s => s.letter !== 'R');
  return (
    <button onClick={() => onPick(k)} aria-pressed={sel === k} aria-label={`${longDate(k)}${ss.length ? `, ${ss.length} séance${ss.length > 1 ? 's' : ''}` : ''}`}
      className={`num flex aspect-square flex-col items-center justify-center rounded-[10px] text-[15px] font-semibold leading-tight ${has ? 'bg-accent text-ink' : ss.length ? 'bg-s1 ring-2 ring-inset ring-accent' : 'bg-s1'} ${k === iso() ? 'outline-2 outline-offset-1 outline-foreground' : ''} ${sel === k ? 'outline-2 outline-offset-1 outline-warn' : ''}`}>
      {n}{ss.length > 0 && <small className="text-[11px] font-extrabold">{ss.map(s => s.letter).join('')}</small>}
    </button>
  );
}
function CalendarBlock() {
  const { S } = useApp();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const now = new Date();
  const [cal, setCal] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const byDate: Record<string, any[]> = {};
  for (const s of S.sessions) (byDate[s.date] = byDate[s.date] || []).push(s);
  const pick = (k: string) => setDay(d => (d === k ? null : k));
  const ws = weekStart(iso());
  const week = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const { y, m } = cal;
  const offset = (new Date(y, m, 1).getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
  return (
    <section>
      <SectionTitle className="flex items-center justify-between">
        <span>{open ? `${MONTHS[m]} ${y}` : 'Cette semaine'}</span>
        <button onClick={() => setOpen(o => !o)} aria-expanded={open} className="-my-2 flex min-h-11 items-center gap-1 text-[13px] font-bold tracking-normal text-muted-foreground normal-case">
          {open ? 'Replier' : 'Voir le mois'}
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={SOFT}><ChevronDown size={18} /></motion.span>
        </button>
      </SectionTitle>
      <div className="grid grid-cols-7 gap-1">
        {DAY_ORDER.map(d => <span key={d} className="py-1 text-center text-[12px] font-bold text-muted-foreground">{DAY_SHORT[d]}</span>)}
      </div>
      <AnimatePresence initial={false} mode="wait">
        {open ? (
          <motion.div key="month" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SOFT} className="overflow-hidden">
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: offset }, (_, i) => <span key={'e' + i} />)}
              {Array.from({ length: nd }, (_, i) => { const k = `${y}-${pad(m + 1)}-${pad(i + 1)}`; return <DayCell key={k} k={k} n={i + 1} byDate={byDate} sel={day} onPick={pick} />; })}
            </div>
            <div className="mt-2 flex justify-between">
              <button className="grid size-12 place-items-center rounded-xl bg-s2" aria-label="Mois précédent" onClick={() => setCal(c => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }))}><ChevronLeft /></button>
              <button className="grid size-12 place-items-center rounded-xl bg-s2" aria-label="Mois suivant" onClick={() => setCal(c => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }))}><ChevronRight /></button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="week" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="grid grid-cols-7 gap-1">
            {week.map(k => <DayCell key={k} k={k} n={+k.slice(8)} byDate={byDate} sel={day} onPick={pick} />)}
          </motion.div>
        )}
      </AnimatePresence>
      {day && (byDate[day]?.length
        ? <Accordion type="single" collapsible defaultValue={byDate[day][0].id} className="mt-2">{byDate[day].map(r => <SessionCard key={r.id} r={r} />)}</Accordion>
        : <p className="mt-2 text-[14px] text-muted-foreground">Aucune séance le {longDate(day)}.</p>)}
    </section>
  );
}

/* ---------- Volume par semaine ---------- */
function VolumeChart() {
  const { S } = useApp();
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(weekStart(iso()), -7 * (7 - i)));
  const vols = weeks.map(w => S.sessions.filter(s => weekStart(s.date) === w).reduce((a, s) => a + (s.volume || 0), 0));
  const vmax = Math.max(...vols, 1);
  return (
    <section>
      <SectionTitle>Volume par semaine <span className="ml-1 font-semibold tracking-normal text-muted-foreground normal-case">reps x poids, en kg</span></SectionTitle>
      <div className="grid h-40 grid-cols-8 items-end gap-2">
        {vols.map((v, i) => (
          <div key={i} className="flex h-full flex-col justify-end gap-1">
            {v > 0 && <span className="num text-center text-[11px] text-muted-foreground">{v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')}k` : Math.round(v)}</span>}
            <motion.div className={`rounded-[3px] ${i === 7 ? 'bg-accent' : 'bg-s3'}`} style={{ height: `${(v / vmax) * 100}%`, originY: 1 }}
              initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: i * 0.03, type: 'spring', stiffness: 260, damping: 30 }} />
            <span className="text-center text-[11px] text-muted-foreground">{shortDate(weeks[i])}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- Panneau « choisir la séance » ---------- */
function SessionPicker() {
  const { ui } = useApp();
  const close = () => setUI({ picker: false });
  return (
    <Dialog.Root open={ui.picker} onOpenChange={o => { if (!o) close(); }}>
      <AnimatePresence>
        {ui.picker && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-[70] bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined}>
              <motion.section className="fixed inset-x-0 bottom-0 z-[71] mx-auto flex max-h-[calc(100dvh-env(safe-area-inset-top)-24px)] max-w-[640px] flex-col rounded-t-2xl bg-s1 shadow-[0_-12px_40px_rgb(0_0_0/0.45)] outline-none"
                initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}>
                <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-s3" aria-hidden="true" />
                <div className="flex shrink-0 items-center gap-3 px-4 pt-2.5 pb-3">
                  <Dialog.Title className="flex-1 text-[26px] font-extrabold tracking-[-0.02em]">Choisir la séance</Dialog.Title>
                  <Dialog.Close className="grid size-12 place-items-center rounded-2xl bg-s2" aria-label="Fermer"><X size={22} strokeWidth={2.6} /></Dialog.Close>
                </div>
                <div className="overflow-y-auto overscroll-contain px-4 pb-4"><SessionPlan /></div>
                <div className="shrink-0 px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+16px)]">
                  <BigButton tone="pri" size="xl" onClick={() => { startSession(); void keepAwake(true); }}>Démarrer {letterName(currentSession().letter)}</BigButton>
                </div>
              </motion.section>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

export function Home() {
  const { S } = useApp();
  const run = started();
  const sess = run ? S.draft : currentSession();
  const restDay = !S.settings.days.includes(new Date().getDay());
  const last = mainSessions(S).slice(-1)[0];
  const yesterday = !run && last && last.date === addDays(iso(), -1) && sess.letter !== 'R';
  const go = () => {
    if (run) setUI({ session: true });
    else startSession();
    void keepAwake(true);
    window.scrollTo(0, 0);
  };
  return (
    <div className="pb-6">
      <BlurFade duration={0.3} blur="4px">
        <div className="grid grid-cols-2 gap-3">
          <DateWidget onOpen={() => { if (!started()) setUI({ picker: true }); else go(); }} />
          <ProgramWidget />
        </div>
      </BlurFade>
      <BlurFade delay={0.06} duration={0.3} blur="4px">
        <div className="mt-4">
          <BigButton tone="pri" size="hero" onClick={go}>{run ? 'Reprendre la séance' : `Démarrer ${letterName(sess.letter)}`}</BigButton>
          <div className="mt-2 flex min-h-11 items-center justify-between gap-3 px-1 text-[14px] text-muted-foreground">
            <span className="flex items-center gap-1.5">{restDay && <><Moon size={15} aria-hidden="true" /> Jour de repos</>}</span>
            {!run && <button className="min-h-11 font-bold underline underline-offset-4" onClick={() => setUI({ picker: true })}>Autre séance</button>}
          </div>
          {yesterday && <p className="rounded-xl border border-warn/30 bg-warn/8 px-3 py-2.5 text-[15px]">Entraîné hier : si le dos tire, choisis Récup.</p>}
        </div>
      </BlurFade>
      <Notices />
      <BlurFade delay={0.12} duration={0.3} blur="4px"><div className="mt-4"><WeeksCard /></div></BlurFade>
      <CalendarBlock />
      <VolumeChart />
      <SessionPicker />
    </div>
  );
}
