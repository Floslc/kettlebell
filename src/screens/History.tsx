// Historique : série de semaines mise en valeur, compteurs, calendrier, volume, tests, séances.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { P } from '@/data';
import { allItems, doneText, getupTotals, rxLabel, weekCounts, weekStreak } from '@/engine/engine';
import { DAY_ORDER, DAY_SHORT, MONTHS, addDays, clock, fmtNum, iso, longDate, pad, shortDate, weekStart } from '@/engine/util';
import { commit, useApp } from '@/store';
import { NumberTicker } from '@/components/ui/number-ticker';
import { ShineBorder } from '@/components/ui/shine-border';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { SectionTitle } from '@/components/app/kit';

function LineChart({ labels, series, target, fmt = (v: number) => String(v) }: { labels: string[]; series: { vals: (number | null)[]; color: string }[]; target?: number; fmt?: (v: number) => string }) {
  const W = 320, H = 160, L = 44, R = 10, T = 14, B = 24;
  const vals = series.flatMap(s => s.vals).filter((v): v is number => v != null);
  if (!vals.length) return null;
  const dataMax = Math.max(...vals), max = Math.max(dataMax, target || 0) * 1.15 || 1, n = labels.length;
  const x = (i: number) => (n === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 block w-full" role="img">
      <line x1={L} y1={H - B} x2={W - R} y2={H - B} stroke="var(--edge)" />
      <text x={L - 6} y={y(dataMax) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">{fmt(dataMax)}</text>
      {target ? <><line x1={L} x2={W - R} y1={y(target)} y2={y(target)} stroke="var(--warn)" strokeWidth={1.5} strokeDasharray="5 4" /><text x={W - R} y={y(target) - 6} textAnchor="end" className="fill-warn text-[10px]">objectif {fmt(target)}</text></> : null}
      {series.map((s, k) => {
        const pts = s.vals.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean) as number[][];
        return (
          <g key={k}>
            {pts.length > 1 && <motion.polyline fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" points={pts.map(p => p.join(',')).join(' ')} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />}
            {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={4} fill={s.color} />)}
          </g>
        );
      })}
      <text x={x(0)} y={H - 6} textAnchor={n === 1 ? 'middle' : 'start'} className="fill-muted-foreground text-[10px]">{labels[0]}</text>
      {n > 1 && <text x={x(n - 1)} y={H - 6} textAnchor="end" className="fill-muted-foreground text-[10px]">{labels[n - 1]}</text>}
    </svg>
  );
}

function SessionCard({ r }: { r: any }) {
  const items = allItems(r).filter(it => it.kind !== 'simple');
  const pains = P.painZones.filter(z => r.pain?.[z.id]).map(z => z.label);
  return (
    <AccordionItem value={r.id}>
      <AccordionTrigger className="min-h-16 py-2">
        <span className="flex items-center gap-3.5 text-left">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-s2 text-[20px] font-extrabold">{r.letter}</span>
          <span><span className="block text-[16px] font-bold text-foreground">{longDate(r.date)}</span><small className="text-[14px] text-muted-foreground">{Math.round(r.durationSec / 60)} min · ressenti {r.feel}/5 · {fmtNum(r.volume)} kg</small></span>
        </span>
      </AccordionTrigger>
      <AccordionContent>
        <div className="pb-3">
          {items.map(it => (
            <div key={it.key} className="flex justify-between gap-3 border-t border-border py-1.5 text-[14px]">
              <span>{it.name}</span><span className="text-right text-muted-foreground">{it.rx ? rxLabel(it.rx) : ''}<br /><b className="text-foreground">{doneText(it)}</b></span>
            </div>
          ))}
          {pains.length > 0 && <p className="mt-2 text-[14px] text-destructive">Gêne : {pains.join(', ')}</p>}
          {r.note && <p className="mt-2 text-[14px] text-muted-foreground">{r.note}</p>}
          <DeleteSession id={r.id} />
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
function DeleteSession({ id }: { id: string }) {
  const [armed, setArmed] = useState(false);
  return (
    <button className={`mt-2 min-h-12 rounded-xl px-4 text-[15px] font-bold ring-2 ring-inset ${armed ? 'bg-destructive text-ink ring-destructive' : 'ring-edge'}`}
      onClick={() => { if (armed) commit(S => { S.sessions = S.sessions.filter(s => s.id !== id); }); else { setArmed(true); setTimeout(() => setArmed(false), 4000); } }}>
      {armed ? 'Confirmer (niveaux inchangés)' : 'Supprimer'}
    </button>
  );
}

export function History() {
  const { S } = useApp();
  const tot = getupTotals(S), tgt = P.getupCounter.target;
  const counts = weekCounts(S), wk = counts[weekStart(iso())] || 0, streak = weekStreak(S);
  const now = new Date();
  const [cal, setCal] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [day, setDay] = useState<string | null>(null);
  const { y, m } = cal;
  const offset = (new Date(y, m, 1).getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
  const byDate: Record<string, any[]> = {};
  for (const s of S.sessions) (byDate[s.date] = byDate[s.date] || []).push(s);
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(weekStart(iso()), -7 * (7 - i)));
  const vols = weeks.map(w => S.sessions.filter(s => weekStart(s.date) === w).reduce((a, s) => a + (s.volume || 0), 0));
  const vmax = Math.max(...vols, 1);
  const recent = S.sessions.slice().reverse().slice(0, 30);

  return (
    <div className="pb-6">
      <header className="mb-4"><h1 className="text-[42px] leading-[1.02] font-extrabold tracking-[-0.025em]">Progrès</h1></header>

      {/* Série de semaines : la carte s'illumine quand au moins une semaine est tenue */}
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
                <span className="text-center text-[10px] text-muted-foreground">{shortDate(w)}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-2.5 rounded-2xl bg-s1 p-4">
        <p className="text-[14px] text-muted-foreground">Get-ups à vide cumulés, objectif {tgt} par côté avant de charger</p>
        {(['G', 'D'] as const).map(s => (
          <div key={s} className="mt-2.5 grid grid-cols-[64px_52px_1fr] items-center gap-2">
            <span>{s === 'G' ? 'Gauche' : 'Droit'}</span>
            <b className="num text-[24px] font-extrabold"><NumberTicker value={tot[s]} /></b>
            <div className="h-2.5 overflow-hidden rounded-full bg-s3"><motion.i className="block h-full origin-left bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, tot[s] / tgt) }} transition={{ type: 'spring', stiffness: 200, damping: 30 }} /></div>
          </div>
        ))}
      </div>

      <SectionTitle>Calendrier</SectionTitle>
      <div className="mb-2.5 flex items-center justify-between">
        <button className="grid size-12 place-items-center rounded-xl bg-s2" aria-label="Mois précédent" onClick={() => setCal(c => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }))}><ChevronLeft /></button>
        <strong className="text-[18px] capitalize">{MONTHS[m]} {y}</strong>
        <button className="grid size-12 place-items-center rounded-xl bg-s2" aria-label="Mois suivant" onClick={() => setCal(c => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }))}><ChevronRight /></button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {DAY_ORDER.map(d => <span key={d} className="py-1 text-center text-[12px] font-bold text-muted-foreground">{DAY_SHORT[d]}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={'e' + i} />)}
        {Array.from({ length: nd }, (_, i) => {
          const k = `${y}-${pad(m + 1)}-${pad(i + 1)}`, ss = byDate[k] || [];
          const has = ss.some(s => s.letter !== 'R');
          return (
            <button key={k} onClick={() => setDay(day === k ? null : k)} aria-pressed={day === k}
              className={`num flex aspect-square flex-col items-center justify-center rounded-[10px] text-[15px] font-semibold leading-tight ${has ? 'bg-accent text-ink' : ss.length ? 'bg-s1 ring-2 ring-inset ring-accent' : 'bg-s1'} ${k === iso() ? 'outline-2 outline-offset-1 outline-foreground' : ''} ${day === k ? 'outline-2 outline-offset-1 outline-warn' : ''}`}>
              {i + 1}{ss.length > 0 && <small className="text-[10px] font-extrabold">{ss.map(s => s.letter).join('')}</small>}
            </button>
          );
        })}
      </div>
      {day && (byDate[day]?.length
        ? <Accordion type="single" collapsible defaultValue={byDate[day][0].id} className="mt-2">{byDate[day].map(r => <SessionCard key={r.id} r={r} />)}</Accordion>
        : <p className="mt-2 text-[14px] text-muted-foreground">Aucune séance le {longDate(day)}.</p>)}

      <SectionTitle>Volume par semaine <span className="ml-1 font-semibold tracking-normal text-muted-foreground normal-case">reps x poids, en kg</span></SectionTitle>
      <div className="grid h-40 grid-cols-8 items-end gap-2">
        {vols.map((v, i) => (
          <div key={i} className="flex h-full flex-col justify-end gap-1">
            {v > 0 && <span className="num text-center text-[10px] text-muted-foreground">{v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')}k` : Math.round(v)}</span>}
            <motion.div className={`rounded-[3px] ${i === 7 ? 'bg-accent' : 'bg-s3'}`} style={{ height: `${(v / vmax) * 100}%`, originY: 1 }}
              initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: i * 0.03, type: 'spring', stiffness: 260, damping: 30 }} />
            <span className="text-center text-[10px] text-muted-foreground">{shortDate(weeks[i])}</span>
          </div>
        ))}
      </div>

      <SectionTitle>Tests</SectionTitle>
      {Object.entries(P.tests).some(([id]) => S.tests.some(r => r.testId === id)) ? Object.entries(P.tests).map(([id, t]) => {
        const recs = S.tests.filter(r => r.testId === id);
        if (!recs.length) return null;
        const labels = recs.map(r => shortDate(r.date));
        if (t.kind === 'chrono') return t.parts!.map((p, i) => (
          <div key={id + i} className="mb-5"><h3 className="text-[16px] font-bold">{t.name}{t.parts!.length > 1 ? ` · ${p.label}` : ''}</h3>
            <LineChart labels={labels} series={[{ vals: recs.map(r => r.parts[i] ?? null), color: 'var(--accent)' }]} target={p.target} fmt={clock} /></div>
        ));
        return <div key={id} className="mb-5"><h3 className="text-[16px] font-bold">{t.name} <span className="text-[13px] font-medium text-muted-foreground">jaune : gauche · blanc : droit</span></h3>
          <LineChart labels={labels} series={[{ vals: recs.map(r => r.reps.G), color: 'var(--accent)' }, { vals: recs.map(r => r.reps.D), color: 'var(--foreground)' }]} /></div>;
      }) : <p className="text-[14px] text-muted-foreground">Aucun test enregistré. Lance-en un depuis l’onglet Tests.</p>}

      <SectionTitle>Séances</SectionTitle>
      {recent.length
        ? <Accordion type="single" collapsible>{recent.map(r => <SessionCard key={r.id} r={r} />)}</Accordion>
        : <p className="text-[14px] text-muted-foreground">Aucune séance validée pour l’instant.</p>}
    </div>
  );
}
