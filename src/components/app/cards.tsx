/*
 * Cartes de l'accueil (esprit app Fitness, sans la copier) : en-tête titre + chevron rond,
 * libellé de période, gros chiffre coloré, mini graphique. Composants maison (Motion, MIT).
 */
import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SOFT, SPRING } from './kit';

export type Tone = 'accent' | 'week' | 'vol' | 'test';
export const TONE: Record<Tone, string> = { accent: 'var(--accent)', week: 'var(--c-week)', vol: 'var(--c-vol)', test: 'var(--c-test)' };

export function Card({ children, className, tint, onClick, label }: { children: ReactNode; className?: string; tint?: Tone; onClick?: () => void; label?: string }) {
  const style = tint ? { background: `color-mix(in oklab, ${TONE[tint]} 11%, #0c0c0d)` } : undefined;
  const cls = cn('relative flex flex-col overflow-hidden rounded-[28px] bg-s1 p-4 text-left', className);
  if (onClick) {
    return <motion.button type="button" onClick={onClick} aria-label={label} whileTap={{ scale: 0.97 }} transition={SPRING} className={cls} style={style}>{children}</motion.button>;
  }
  return <div className={cls} style={style}>{children}</div>;
}

/** Titre de carte + petit chevron rond (purement visuel : toute la carte est le bouton). */
export function CardHead({ title, tone = 'accent', wrap = false }: { title: string; tone?: Tone; wrap?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-2', wrap ? 'items-start' : 'items-center')}>
      <span className={cn('text-[16px] font-bold', wrap ? 'line-clamp-2 leading-tight' : 'truncate')}>{title}</span>
      <span className="grid size-7 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in oklab, ${TONE[tone]} 18%, #1c1c1f)`, color: TONE[tone] }} aria-hidden="true">
        <ChevronRight size={16} strokeWidth={3} />
      </span>
    </div>
  );
}
export function Period({ children }: { children: ReactNode }) {
  return <span className="mt-2 text-[13px] font-semibold text-muted-foreground">{children}</span>;
}
export function BigValue({ children, tone = 'accent', unit }: { children: ReactNode; tone?: Tone; unit?: string }) {
  return (
    <span className="num text-[34px] leading-[1.05] font-extrabold tracking-[-0.02em]" style={{ color: TONE[tone] }}>
      {children}{unit && <small className="ml-0.5 text-[17px] font-bold">{unit}</small>}
    </span>
  );
}

/** Icône kettlebell (dessin géométrique). */
export function KettlebellIcon({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden="true">
      <path d="M10.5 12.5 C9.5 5.5 22.5 5.5 21.5 12.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M16 11 a9.5 9.5 0 1 1 -0.01 0 Z" fill="currentColor" />
      <rect x="9" y="26.5" width="14" height="2.5" rx="1.25" fill="currentColor" />
    </svg>
  );
}

/** Anneau unique (séances faites sur l'objectif de la semaine). */
export function Ring({ value, max, size = 92, stroke = 12, tone = 'accent' }: { value: number; max: number; size?: number; stroke?: number; tone?: Tone }) {
  const r = (size - stroke) / 2, c = TONE[tone];
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${value} sur ${max}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`color-mix(in oklab, ${c} 22%, #101012)`} strokeWidth={stroke} />
      <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c} strokeWidth={stroke} strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`} initial={{ pathLength: 0 }} animate={{ pathLength: max ? Math.min(1, value / max) : 0 }}
        transition={{ type: 'spring', stiffness: 120, damping: 22, delay: 0.1 }} style={{ opacity: value ? 1 : 0 }} />
    </svg>
  );
}

/** Mini barres (8 semaines) ; la dernière est la semaine en cours, en couleur pleine. */
export function MiniBars({ vals, tone, max }: { vals: number[]; tone: Tone; max?: number }) {
  const m = max ?? Math.max(...vals, 1), c = TONE[tone];
  return (
    <div className="mt-auto grid h-12 grid-cols-8 items-end gap-1" aria-hidden="true">
      {vals.map((v, i) => (
        <motion.span key={i} className="rounded-[3px]" style={{ height: `${Math.max(v ? 8 : 4, (v / m) * 100)}%`, background: i === vals.length - 1 ? c : `color-mix(in oklab, ${c} ${v ? 45 : 16}%, #151517)`, originY: 1 }}
          initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...SOFT, delay: 0.05 + i * 0.025 }} />
      ))}
    </div>
  );
}

/** Mini courbe (temps de test). Plus bas = mieux : l'axe est inversé pour que progresser monte. */
export function Sparkline({ vals, tone, invert = false }: { vals: number[]; tone: Tone; invert?: boolean }) {
  const W = 120, H = 44, c = TONE[tone];
  if (vals.length < 2) return <div className="mt-auto h-11 rounded-xl" style={{ background: `color-mix(in oklab, ${c} 12%, #151517)` }} aria-hidden="true" />;
  const mn = Math.min(...vals), mx = Math.max(...vals), span = mx - mn || 1;
  const pts = vals.map((v, i) => [4 + (i * (W - 8)) / (vals.length - 1), invert ? 4 + ((v - mn) / span) * (H - 8) : H - 4 - ((v - mn) / span) * (H - 8)]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-auto h-11 w-full" aria-hidden="true">
      <motion.polyline points={pts.map(p => p.join(',')).join(' ')} fill="none" stroke={c} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.1 }} />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={4} fill={c} />
    </svg>
  );
}

/** Panneau du bas générique (détail d'une carte, choix de séance). */
export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-[70] bg-black/65" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined}>
              <motion.section className="fixed inset-x-0 bottom-0 z-[71] mx-auto flex max-h-[calc(100dvh-env(safe-area-inset-top)-24px)] max-w-[640px] flex-col rounded-t-[28px] bg-s1 shadow-[0_-12px_40px_rgb(0_0_0/0.5)] outline-none"
                initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}>
                <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-s3" aria-hidden="true" />
                <div className="flex shrink-0 items-center gap-3 px-4 pt-2.5 pb-3">
                  <Dialog.Title className="flex-1 text-[26px] font-extrabold tracking-[-0.02em]">{title}</Dialog.Title>
                  <Dialog.Close className="grid size-11 place-items-center rounded-full bg-s2" aria-label="Fermer"><X size={20} strokeWidth={2.6} /></Dialog.Close>
                </div>
                <div className="overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+20px)]">{children}</div>
                {footer && <div className="shrink-0 px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+16px)]">{footer}</div>}
              </motion.section>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
