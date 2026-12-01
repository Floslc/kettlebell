/*
 * Accueil en grille de cartes (esprit app Fitness d'Apple, sans la copier) :
 * titre daté, carte « prochaine séance » pleine largeur, puis cartes carrées sur 2 colonnes.
 * Chaque carte : titre + chevron, période, gros chiffre coloré, mini graphique ; un tap ouvre le détail.
 * Couleurs : jaune-vert = séances et action, violet = semaines et programme, orange = volume, cyan = tests.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { motion } from 'motion/react';
import { Moon, Play } from 'lucide-react';
import { P } from '@/data';
import { TS, estimateMin, mainSessions, phaseFor, programWeek, rxLabel, trackName, weekCounts, weekStreak } from '@/engine/engine';
import { DAYS, MONTHS, addDays, clock, fmtNum, iso, weekStart } from '@/engine/util';
import { sessionDate, sessionLine, sessionName } from '@/engine/naming';
import { currentSession, setUI, startSession, started, useApp } from '@/store';
import { keepAwake } from '@/feedback';
import { Accordion } from '@/components/ui/accordion';
import { BlurFade } from '@/components/ui/blur-fade';
import { BigButton, SPRING, SectionTitle } from '@/components/app/kit';
import { BigValue, Card, CardHead, KettlebellIcon, MiniBars, Period, Ring, Sheet, Sparkline } from '@/components/app/cards';
import { SessionCard } from '@/components/app/HistoryParts';
import { CalendarBlock, VolumeChart, WeeksCard } from './HomeDetails';
import { Ambient } from '@/components/app/Ambient';
import { Notices, SessionPlan } from './Session';

type Detail = null | 'weeks' | 'volume' | 'sessions' | 'program';
const last8 = () => Array.from({ length: 8 }, (_, i) => addDays(weekStart(iso()), -7 * (7 - i)));

/* ---------- Carte principale : la prochaine séance ---------- */
function NextSessionCard({ onPick }: { onPick: () => void }) {
  const { S } = useApp();
  const run = started();
  const sess = run ? S.draft : currentSession();
  const nEx = sess.blocks.filter((b: any) => b.id !== 'warmup').reduce((a: number, b: any) => a + b.items.length, 0);
  const restDay = !S.settings.days.includes(new Date().getDay());
  const last = mainSessions(S).slice(-1)[0];
  const yesterday = !run && last && last.date === addDays(iso(), -1) && sess.letter !== 'R';
  const go = () => { if (run) setUI({ session: true }); else startSession(); void keepAwake(true); window.scrollTo(0, 0); };
  return (
    <Card tint="accent" className="min-h-[196px]">
      <div className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-2 text-accent">
          <span className="grid size-11 place-items-center rounded-full bg-accent/15"><KettlebellIcon size={24} /></span>
          <span className="text-[15px] font-bold">{run ? 'En cours' : 'Prochaine séance'}</span>
        </span>
        <motion.button onClick={go} whileTap={{ scale: 0.9 }} transition={SPRING} aria-label={run ? `Reprendre la ${sessionName(sessionDate(sess)).toLowerCase()}` : `Démarrer la ${sessionName(iso()).toLowerCase()}`}
          className="grid size-16 shrink-0 place-items-center rounded-full bg-accent text-ink shadow-[0_6px_18px_rgb(0_0_0/0.45)]">
          <Play size={28} fill="currentColor" strokeWidth={0} className="translate-x-[2px]" />
        </motion.button>
      </div>
      <h2 className="mt-auto pt-4 text-[34px] leading-none font-extrabold tracking-[-0.025em]">{sessionName(sessionDate(sess))}</h2>
      <p className="num mt-1.5 text-[16px] font-semibold text-muted-foreground">
        {sessionLine(sess)}
      </p>
      <p className="num mt-0.5 text-[14px] text-muted-foreground">
        {run ? `En cours · ${clock((Date.now() - S.draft.startedAt) / 1000)} · ${nEx} exercices` : `Environ ${estimateMin(sess)} min · ${nEx} exercices`}
      </p>
      {(restDay || !run) && (
        <div className="mt-2 flex min-h-11 items-center justify-between gap-3 text-[14px] text-muted-foreground">
          <span className="flex items-center gap-1.5">{restDay && <><Moon size={15} aria-hidden="true" /> Jour de repos</>}</span>
          {!run && <button className="min-h-11 font-bold text-foreground underline underline-offset-4" onClick={onPick}>Autre séance</button>}
        </div>
      )}
      {yesterday && <p className="mt-1 text-[14px] text-warn">Entraîné hier : si le dos tire, choisis Récup.</p>}
    </Card>
  );
}

export function Home() {
  const { S, ui } = useApp();
  const [detail, setDetail] = useState<Detail>(null);
  const now = new Date();
  const counts = weekCounts(S), weeks = last8();
  const wk = counts[weekStart(iso())] || 0, streak = weekStreak(S);
  const vols = weeks.map(w => S.sessions.filter(s => weekStart(s.date) === w).reduce((a, s) => a + (s.volume || 0), 0));
  const pw = programWeek(S), ph = phaseFor(pw);
  const lastTest = S.tests.slice(-1)[0];
  const lt = lastTest ? P.tests[lastTest.testId] : null;
  const ltSeries = lastTest ? S.tests.filter(r => r.testId === lastTest.testId).map(r => (lt!.kind === 'chrono' ? r.total : r.reps.G + r.reps.D)) : [];
  const ws = weekStart(iso());
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const total = mainSessions(S).length;

  return (
    <div className="relative pb-6">
      <Ambient height={440} />
      <div className="relative z-10">
      <header className="mb-4">
        <p className="text-[15px] font-bold text-accent capitalize">{DAYS[now.getDay()]}</p>
        <h1 className="text-[40px] leading-[1.02] font-extrabold tracking-[-0.025em]">{now.getDate()} {MONTHS[now.getMonth()]}</h1>
      </header>

      <BlurFade duration={0.3} blur="4px"><NextSessionCard onPick={() => setUI({ picker: true })} /></BlurFade>
      <Notices />

      <div className="mt-3 grid grid-cols-2 gap-3">
        {[
          <Card key="goal" className="aspect-square" onClick={() => setDetail('sessions')} label={`Objectif de la semaine : ${wk} séances sur ${P.sessionsPerWeek}. Voir le calendrier`}>
            <CardHead title="Objectif" />
            <Period>Cette semaine</Period>
            <div className="mt-auto flex items-center gap-3">
              <Ring value={wk} max={P.sessionsPerWeek} size={78} stroke={11} />
              <BigValue unit={`/${P.sessionsPerWeek}`}>{wk}</BigValue>
            </div>
          </Card>,
          <Card key="prog" className="aspect-square" onClick={() => setDetail('program')} label={`Programme : semaine ${pw} sur ${P.totalWeeks}, phase ${ph.name}. Voir le détail`}>
            <CardHead title="Programme" tone="week" />
            <Period>{ph.name}</Period>
            <BigValue tone="week" unit={`/${P.totalWeeks}`}>{pw}</BigValue>
            <div className="mt-auto h-2 overflow-hidden rounded-full" style={{ background: 'color-mix(in oklab, var(--c-week) 18%, #151517)' }} aria-hidden="true">
              <motion.div className="h-full origin-left rounded-full bg-week" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, pw / P.totalWeeks) }} transition={{ type: 'spring', stiffness: 140, damping: 24 }} />
            </div>
          </Card>,
          <Card key="weeks" className="aspect-square" onClick={() => setDetail('weeks')} label={`Semaines tenues d'affilée : ${streak}. Voir le détail`}>
            <CardHead title="Semaines" tone="week" />
            <Period>Tenues d'affilée</Period>
            <BigValue tone="week">{streak}</BigValue>
            <MiniBars vals={weeks.map(w => counts[w] || 0)} max={P.sessionsPerWeek} tone="week" />
          </Card>,
          <Card key="vol" className="aspect-square" onClick={() => setDetail('volume')} label={`Volume de la semaine : ${fmtNum(vols[7])} kilos. Voir le détail`}>
            <CardHead title="Volume" tone="vol" />
            <Period>Cette semaine</Period>
            <BigValue tone="vol" unit="kg">{vols[7] >= 10000 ? `${(vols[7] / 1000).toFixed(1).replace('.', ',')}k` : fmtNum(vols[7])}</BigValue>
            <MiniBars vals={vols} tone="vol" />
          </Card>,
          <Card key="test" className="aspect-square" onClick={() => setUI({ tab: 'tests' })} label={lastTest ? `Dernier test : ${lt!.name}. Ouvrir les tests` : 'Aucun test encore. Ouvrir les tests'}>
            <CardHead title="Dernier test" tone="test" />
            <Period>{lastTest ? lt!.name : 'Pas encore fait'}</Period>
            <BigValue tone="test">{lastTest ? (lt!.kind === 'chrono' ? clock(lastTest.total) : `${lastTest.reps.G}+${lastTest.reps.D}`) : 'À faire'}</BigValue>
            <Sparkline vals={ltSeries} tone="test" invert={lt?.kind === 'chrono'} />
          </Card>,
          <Card key="sess" className="aspect-square" onClick={() => setDetail('sessions')} label={`Séances : ${total} au total. Voir le calendrier et l'historique`}>
            <CardHead title="Séances" />
            <Period>Au total</Period>
            <BigValue>{total}</BigValue>
            <div className="mt-auto grid grid-cols-7 gap-1" aria-hidden="true">
              {weekDays.map(d => {
                const n = S.sessions.filter(s => s.date === d).length;
                return <span key={d} className="h-6 rounded-[6px]" style={{ background: n ? 'var(--accent)' : d === iso() ? 'color-mix(in oklab, var(--accent) 28%, #151517)' : 'color-mix(in oklab, var(--accent) 12%, #151517)' }} />;
              })}
            </div>
          </Card>,
        ].map((c, i) => <BlurFade key={i} delay={0.05 + i * 0.04} duration={0.3} blur="4px" className="grid">{c}</BlurFade>)}
      </div>

      </div>
      <Sheet open={detail === 'weeks'} onClose={() => setDetail(null)} title="Semaines tenues"><WeeksCard /></Sheet>
      <Sheet open={detail === 'volume'} onClose={() => setDetail(null)} title="Volume"><VolumeChart /></Sheet>
      <Sheet open={detail === 'sessions'} onClose={() => setDetail(null)} title="Séances">
        <CalendarBlock />
        <SectionTitle>Historique</SectionTitle>
        {S.sessions.length
          ? <Accordion type="single" collapsible>{S.sessions.slice().reverse().slice(0, 30).map(r => <SessionCard key={r.id} r={r} />)}</Accordion>
          : <p className="text-[14px] text-muted-foreground">Aucune séance validée pour l’instant.</p>}
      </Sheet>
      <Sheet open={detail === 'program'} onClose={() => setDetail(null)} title="Programme">
        <div className="grid gap-2">
          {P.phases.map(p => (
            <div key={p.id} className={`rounded-2xl p-3.5 ${p.id === ph.id ? 'ring-2 ring-week ring-inset' : 'bg-s2'}`}>
              <p className="font-bold">{p.name}</p>
              <p className="text-[14px] text-muted-foreground">Semaine{p.to === p.from ? '' : 's'} {p.from}{p.to ? ` à ${p.to}` : ' et suivantes'}{p.id === ph.id ? ` · tu es en semaine ${pw}` : ''}</p>
            </div>
          ))}
        </div>
        <SectionTitle>Niveaux actuels</SectionTitle>
        {Object.keys(P.tracks).map(id => {
          const tr = P.tracks[id], ts = TS(S, id), lv = Math.min(ts.level, tr.levels.length - 1);
          return (
            <div key={id} className="flex items-baseline justify-between gap-3 border-b border-border py-2.5">
              <span className="font-semibold">{trackName(id)}</span>
              <span className="num shrink-0 text-[14px] text-muted-foreground">{rxLabel(tr.levels[lv])}</span>
            </div>
          );
        })}
        <p className="mt-3 text-[13px] text-muted-foreground">Les niveaux se règlent à la main dans Réglages.</p>
      </Sheet>
      <Sheet open={ui.picker} onClose={() => setUI({ picker: false })} title="Choisir la séance"
        footer={<BigButton tone="pri" size="xl" onClick={() => { startSession(); void keepAwake(true); }}>Démarrer la séance</BigButton>}>
        <SessionPlan />
      </Sheet>
    </div>
  );
}
