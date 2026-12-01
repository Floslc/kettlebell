// Graphique en ligne (tests) et carte de séance (calendrier) : partagés par Accueil et Tests.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { motion } from 'motion/react';
import { P } from '@/data';
import { allItems, doneText, rxLabel } from '@/engine/engine';
import { fmtNum, parseIso } from '@/engine/util';
import { sessionLine, sessionNameLong } from '@/engine/naming';
import { commit } from '@/store';
import { AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';

export function LineChart({ labels, series, target, fmt = (v: number) => String(v) }: { labels: string[]; series: { vals: (number | null)[]; color: string }[]; target?: number; fmt?: (v: number) => string }) {
  const W = 320, H = 160, L = 44, R = 10, T = 14, B = 24;
  const vals = series.flatMap(s => s.vals).filter((v): v is number => v != null);
  if (!vals.length) return null;
  const dataMax = Math.max(...vals), max = Math.max(dataMax, target || 0) * 1.15 || 1, n = labels.length;
  const x = (i: number) => (n === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (n - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 block w-full" role="img">
      <line x1={L} y1={H - B} x2={W - R} y2={H - B} stroke="var(--edge)" />
      <text x={L - 6} y={y(dataMax) + 4} textAnchor="end" className="fill-muted-foreground text-[11px]">{fmt(dataMax)}</text>
      {target ? <><line x1={L} x2={W - R} y1={y(target)} y2={y(target)} stroke="var(--warn)" strokeWidth={1.5} strokeDasharray="5 4" /><text x={W - R} y={y(target) - 6} textAnchor="end" className="fill-warn text-[11px]">objectif {fmt(target)}</text></> : null}
      {series.map((s, k) => {
        const pts = s.vals.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean) as number[][];
        return (
          <g key={k}>
            {pts.length > 1 && <motion.polyline fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" points={pts.map(p => p.join(',')).join(' ')} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />}
            {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={4} fill={s.color} />)}
          </g>
        );
      })}
      <text x={x(0)} y={H - 6} textAnchor={n === 1 ? 'middle' : 'start'} className="fill-muted-foreground text-[11px]">{labels[0]}</text>
      {n > 1 && <text x={x(n - 1)} y={H - 6} textAnchor="end" className="fill-muted-foreground text-[11px]">{labels[n - 1]}</text>}
    </svg>
  );
}

export function SessionCard({ r }: { r: any }) {
  const items = allItems(r).filter(it => it.kind !== 'simple');
  const pains = P.painZones.filter(z => r.pain?.[z.id]).map(z => z.label);
  return (
    <AccordionItem value={r.id}>
      <AccordionTrigger className="min-h-16 py-2">
        <span className="flex items-center gap-3.5 text-left">
          <span className="num grid size-11 shrink-0 place-items-center rounded-xl bg-s2 text-[20px] font-extrabold" aria-hidden="true">{parseIso(r.date).getDate()}</span>
          <span><span className="block text-[16px] font-bold text-foreground">{sessionNameLong(r.date)}</span><small className="text-[14px] text-muted-foreground">{sessionLine(r)} · {Math.round(r.durationSec / 60)} min · {fmtNum(r.volume)} kg</small></span>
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

