// Bibliothèque des exercices : vignette + repères, un tap ouvre la fiche (image partagée).
import { ChevronRight } from 'lucide-react';
import { EXERCISE_GROUPS, P, exOf, fiche } from '@/data';
import { setUI } from '@/store';
import { BlurFade } from '@/components/ui/blur-fade';
import { SectionTitle, Thumb } from '@/components/app/kit';

export function Library() {
  let n = 0;
  return (
    <div className="pb-6">
      <header className="mb-2">
        <h1 className="text-[42px] leading-[1.02] font-extrabold tracking-[-0.025em]">Exercices</h1>
        <p className="mt-1.5 text-[16px] text-muted-foreground">Touche un exercice pour voir comment le faire.</p>
      </header>
      {EXERCISE_GROUPS.map(g => (
        <section key={g.label}>
          <SectionTitle>{g.label}</SectionTitle>
          {g.ids.filter(id => P.exercises[id]).map(id => {
            const f = fiche(id), ex = exOf(id), i = n++;
            return (
              <BlurFade key={id} delay={Math.min(i, 10) * 0.025} duration={0.28} blur="4px" inView>
                <button onClick={() => setUI({ sheet: id })} className="flex min-h-[76px] w-full items-center gap-3.5 border-b border-border py-2.5 text-left">
                  <Thumb id={id} src={f?.images?.[0]} size={56} className="rounded-xl" />
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <strong className="text-[18px] font-bold">{ex.name}</strong>
                    <small className="truncate text-[14px] text-muted-foreground">{f ? f.cues.join(' · ') : ex.cue}</small>
                  </span>
                  <ChevronRight className="shrink-0 text-muted-foreground" size={20} strokeWidth={2.4} />
                </button>
              </BlurFade>
            );
          })}
        </section>
      ))}
    </div>
  );
}
