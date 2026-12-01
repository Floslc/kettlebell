// Fiche exercice : panneau du bas (Radix Dialog + Motion), image partagée avec la vignette,
// glisser vers le bas pour fermer. Détails repliés dans l'accordéon Fluid Functionalism.
import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { P, exOf, fiche } from '@/data';
import { setUI, useApp } from '@/store';
import { getupTotals } from '@/engine/engine';
import { SOFT } from './kit';

const yt = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

function Frames({ id, images, name }: { id: string; images: string[]; name: string }) {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!auto || reduce || images.length < 2) return;
    const iv = setInterval(() => setI(x => (x + 1) % images.length), 1400);
    return () => clearInterval(iv);
  }, [auto, reduce, images.length]);
  const cap = ['Départ', 'Fin'];
  return (
    <div>
      <motion.div layoutId={`ex-img-${id}`} transition={SOFT} className="relative aspect-square overflow-hidden rounded-2xl bg-[#dcecf6]">
        {images.map((src, j) => (
          <motion.img key={src} src={src} alt={`${name}, position ${cap[j]?.toLowerCase() ?? j + 1}`} width={512} height={512} decoding="async"
            className="absolute inset-0 size-full object-cover" initial={false} animate={{ opacity: j === i ? 1 : 0 }} transition={{ duration: 0.35 }} />
        ))}
      </motion.div>
      {images.length > 1 && (
        <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label="Position">
          {images.map((_, j) => (
            <button key={j} aria-pressed={i === j} onClick={() => { setAuto(false); setI(j); }}
              className={`h-11 rounded-xl text-[15px] font-bold ${i === j ? 'bg-foreground text-ink' : 'bg-s2 text-muted-foreground'}`}>{cap[j]}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ExerciseSheet() {
  const { S, ui } = useApp();
  const id = ui.sheet;
  const close = () => setUI({ sheet: null });
  const drag = useDragControls();
  const ex = id ? exOf(id) : null;
  const f = id ? fiche(id) : null;
  return (
    <Dialog.Root open={!!id} onOpenChange={o => { if (!o) close(); }}>
      <AnimatePresence>
        {id && ex && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-[70] bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined}>
              <motion.section
                className="fixed inset-x-0 bottom-0 z-[71] mx-auto flex max-h-[calc(100dvh-env(safe-area-inset-top)-24px)] max-w-[640px] flex-col rounded-t-2xl bg-s1 shadow-[0_-12px_40px_rgb(0_0_0/0.45)] outline-none"
                initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 38 }}
                drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
                onDragEnd={(_, info) => { if (info.offset.y > 110 || info.velocity.y > 600) close(); }}
              >
                <div className="shrink-0 touch-none" onPointerDown={e => drag.start(e)}>
                <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-s3" aria-hidden="true" />
                <div className="flex items-center gap-3 px-4 pt-2.5 pb-3">
                  <Dialog.Title className="min-w-0 flex-1 text-[28px] leading-[1.1] font-extrabold tracking-[-0.02em]">{ex.name}</Dialog.Title>
                  {f?.video && <a className="grid h-12 place-items-center rounded-2xl bg-s2 px-4 text-[16px] font-extrabold" href={yt(f.video)} target="_blank" rel="noopener">Vidéo</a>}
                  <Dialog.Close className="grid size-12 place-items-center rounded-2xl bg-s2" aria-label="Fermer la fiche"><X size={22} strokeWidth={2.6} /></Dialog.Close>
                </div>
                </div>
                <div className="overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+28px)]">
                  {f?.images?.length ? <Frames id={id} images={f.images} name={ex.name} /> : null}
                  {f?.imageNote && <p className="mt-2 text-[14px] font-semibold text-warn">{f.imageNote}</p>}

                  {f ? (
                    <>
                      <ul className="mt-4 grid gap-2">
                        {f.cues.map(c => (
                          <li key={c} className="flex items-baseline gap-3 text-[24px] leading-[1.15] font-extrabold tracking-[-0.02em]">
                            <span className="size-2.5 shrink-0 -translate-y-1 rounded-[3px] bg-accent" aria-hidden="true" />{c}
                          </li>
                        ))}
                      </ul>
                      <h3 className="mt-7 mb-2.5 text-[13px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">Étapes</h3>
                      <ol className="grid gap-2">
                        {f.steps.map((s, i) => (
                          <li key={s.t} className="grid grid-cols-[30px_1fr] items-center gap-2.5 text-[16px] text-muted-foreground">
                            <span className="num grid size-[30px] place-items-center rounded-[9px] bg-s2 text-[15px] font-extrabold text-accent">{i + 1}</span>
                            <span><b className="font-bold text-foreground">{s.t}</b> {s.s}</span>
                          </li>
                        ))}
                      </ol>
                      <h3 className="mt-7 mb-2.5 text-[13px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">À éviter</h3>
                      <ul className="grid gap-2">
                        {f.mistakes.map(m => (
                          <li key={m.s} className="flex items-center gap-2.5 text-[16px] font-semibold"><X size={18} className="shrink-0 text-warn" strokeWidth={2.6} />{m.s}</li>
                        ))}
                      </ul>
                      <h3 className="mt-7 mb-2.5 text-[13px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">Muscles</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {f.muscles.main.map(m => <span key={m} className="rounded-[10px] px-2.5 py-1.5 text-[14px] font-semibold text-accent ring-[1.5px] ring-inset ring-accent">{m}</span>)}
                        {f.muscles.also.map(m => <span key={m} className="rounded-[10px] bg-s2 px-2.5 py-1.5 text-[14px] font-semibold text-muted-foreground">{m}</span>)}
                      </div>
                      {(id === 'getup' || id === 'getup_load') && (() => {
                    const tot = getupTotals(S), tgt = P.getupCounter.target;
                    return (
                      <div className="mt-4 rounded-2xl bg-s2 p-4">
                        <p className="text-[14px] text-muted-foreground">Get-ups à vide cumulés : {tgt} par côté avant de charger</p>
                        {(['G', 'D'] as const).map(sd => (
                          <div key={sd} className="mt-2.5 grid grid-cols-[64px_52px_1fr] items-center gap-2">
                            <span className="text-[15px]">{sd === 'G' ? 'Gauche' : 'Droit'}</span>
                            <b className="num text-[24px] font-extrabold">{tot[sd]}</b>
                            <div className="h-2.5 overflow-hidden rounded-full bg-s3"><motion.i className="block h-full origin-left bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, tot[sd] / tgt) }} transition={SOFT} /></div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                      <Accordion type="single" collapsible className="mt-7 border-t border-border">
                        <AccordionItem value="details">
                          <AccordionTrigger className="min-h-14 text-[17px] font-extrabold">Détails</AccordionTrigger>
                          <AccordionContent>
                            <div className="grid gap-2 pb-2 text-[15px] leading-relaxed text-muted-foreground">
                              <p className="font-semibold text-foreground">{ex.cue}</p>
                              {f.details?.intro && <p>{f.details.intro}</p>}
                              <ol className="grid list-decimal gap-1.5 pl-5">{f.steps.map(s => <li key={s.t}><b className="text-foreground">{s.t}.</b> {s.d}</li>)}</ol>
                              <ul className="grid list-disc gap-1.5 pl-5">{f.mistakes.map(m => <li key={m.s}>{m.d}</li>)}</ul>
                              {f.details?.forYou && <p className="rounded-xl border border-warn/35 bg-warn/10 px-3.5 py-3 text-foreground">{f.details.forYou}</p>}
                              {f.video && <p className="text-[13px]">Le bouton Vidéo ouvre une recherche YouTube : « {f.video} ».</p>}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    </>
                  ) : <p className="mt-2 text-muted-foreground">{ex.cue}</p>}
                </div>
              </motion.section>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
