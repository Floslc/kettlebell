// Exercices : cartes teintées sur 2 colonnes, avec l'illustration. Un tap ouvre la fiche (image partagée).
import { motion } from 'motion/react';
import { EXERCISE_GROUPS, P, exOf, fiche } from '@/data';
import { setUI } from '@/store';
import { BlurFade } from '@/components/ui/blur-fade';
import { SOFT } from '@/components/app/kit';
import { Card, CardHead, type Tone } from '@/components/app/cards';

// Une teinte par famille, prise dans la palette des mesures.
const GROUP_TONE: Tone[] = ['test', 'accent', 'vol', 'week', 'test'];

export function Library() {
  let n = 0;
  return (
    <div className="pb-6">
      <header className="mb-2">
        <h1 className="text-[40px] leading-[1.02] font-extrabold tracking-[-0.025em]">Exercices</h1>
        <p className="mt-1.5 text-[16px] text-muted-foreground">Touche un exercice pour voir comment le faire.</p>
      </header>
      {EXERCISE_GROUPS.map((g, gi) => (
        <section key={g.label}>
          <h2 className="mt-7 mb-3 text-[20px] font-extrabold tracking-[-0.01em]">{g.label}</h2>
          <div className="grid grid-cols-2 gap-3">
            {g.ids.filter(id => P.exercises[id]).map(id => {
              const f = fiche(id), ex = exOf(id), i = n++;
              const img = f?.images?.[0];
              return (
                <BlurFade key={id} delay={Math.min(i, 8) * 0.03} duration={0.28} blur="4px" inView className="grid">
                  <Card tint={GROUP_TONE[gi % GROUP_TONE.length]} className="gap-2.5 p-3" onClick={() => setUI({ sheet: id })} label={`${ex.name} : voir la fiche`}>
                    {img
                      ? <motion.img layoutId={`ex-img-${id}`} transition={SOFT} src={img} alt="" decoding="async" loading="lazy" className="aspect-square w-full rounded-[20px] bg-[#dcecf6] object-cover" />
                      : <div className="aspect-square w-full rounded-[20px] bg-s2" />}
                    <CardHead title={ex.name} tone={GROUP_TONE[gi % GROUP_TONE.length]} wrap />
                    <span className="-mt-1 line-clamp-2 text-[13px] leading-snug text-muted-foreground">{f ? f.cues.join(' · ') : ex.cue}</span>
                  </Card>
                </BlurFade>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
