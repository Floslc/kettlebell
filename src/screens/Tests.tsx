// Tests chronométrés : objectif S&S en tête, puis chaque test avec son meilleur résultat.
import { P } from '@/data';
import { bestOf } from '@/engine/engine';
import { clock, shortDate } from '@/engine/util';
import { LineChart } from '@/components/app/HistoryParts';
import { setUI, useApp } from '@/store';
import { BlurFade } from '@/components/ui/blur-fade';
import { BigButton, SectionTitle } from '@/components/app/kit';

export function Tests() {
  const { S } = useApp();
  const g = P.tests[P.goal.test];
  return (
    <div className="pb-6">
      <header className="mb-4">
        <h1 className="text-[42px] leading-[1.02] font-extrabold tracking-[-0.025em]">Tests</h1>
        <p className="mt-1.5 text-[16px] text-muted-foreground">Chronomètre tes tests et suis tes temps.</p>
      </header>
      <BlurFade duration={0.3} blur="4px">
        <div className="rounded-2xl border border-accent/30 bg-accent/6 p-4">
          <p className="text-[13px] font-extrabold tracking-[0.08em] text-accent uppercase">Objectif long terme</p>
          <h2 className="mt-1 text-[26px] font-extrabold tracking-[-0.02em]">{P.goal.title}</h2>
          <p className="mt-1">{P.goal.text}</p>
          <p className="mt-2 text-[14px] text-muted-foreground">{bestOf(S, P.goal.test) || 'Pas encore tenté. Il demande le swing à une main et le get-up chargé : vise-le après les 8 semaines.'}</p>
          <BigButton className="mt-3" onClick={() => setUI({ test: { id: P.goal.test, k: null } })}>Lancer : {g.name}</BigButton>
        </div>
      </BlurFade>
      {Object.entries(P.tests).filter(([id]) => id !== P.goal.test).map(([id, t], i) => (
        <BlurFade key={id} delay={0.05 * (i + 1)} duration={0.3} blur="4px">
          <div className="border-b border-border py-5">
            <h3 className="text-[21px] font-bold">{t.name}</h3>
            <p className="mt-1 text-[14px] text-muted-foreground">{t.desc}</p>
            {bestOf(S, id) && <p className="mt-1.5 font-bold text-accent">{bestOf(S, id)}</p>}
            <BigButton className="mt-3" onClick={() => setUI({ test: { id, k: null } })}>Lancer</BigButton>
          </div>
        </BlurFade>
      ))}
      <SectionTitle>Évolution</SectionTitle>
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
      }) : <p className="text-[14px] text-muted-foreground">Aucun test enregistré pour l’instant : tes temps s’afficheront ici.</p>}
    </div>
  );
}
