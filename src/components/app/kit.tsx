/*
 * Composants maison (Motion, licence MIT) qui remplacent RareUI :
 * bouton à ressort, compteur à chiffres qui défilent, bouton « maintenir pour confirmer »,
 * barre d'avancement, vignette partagée, toast.
 */
import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AnimatePresence, motion, useAnimationControls, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { cn } from '@/lib/utils';
import { useApp } from '@/store';

export const SPRING = { type: 'spring', stiffness: 520, damping: 32, mass: 0.7 } as const;
export const SOFT = { type: 'spring', stiffness: 300, damping: 30 } as const;

/* ---------- Bouton à ressort ---------- */
type BigButtonProps = HTMLMotionProps<'button'> & { tone?: 'pri' | 'sec' | 'ghost' | 'danger'; size?: 'md' | 'lg' | 'xl' | 'hero' };
export const BigButton = forwardRef<HTMLButtonElement, BigButtonProps>(function BigButton({ tone = 'sec', size = 'lg', className, children, ...rest }, ref) {
  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.95 }}
      transition={SPRING}
      className={cn(
        'w-full select-none rounded-2xl font-extrabold tracking-[-0.01em] disabled:opacity-40',
        size === 'md' && 'min-h-14 px-4 text-[17px]',
        size === 'lg' && 'min-h-16 px-5 text-[19px]',
        size === 'xl' && 'min-h-[76px] px-6 text-[22px] rounded-[20px]',
        size === 'hero' && 'min-h-24 px-6 text-[26px] rounded-[24px]',
        tone === 'pri' && 'bg-accent text-ink',
        tone === 'sec' && 'bg-s2 text-foreground active:bg-s3',
        tone === 'ghost' && 'bg-transparent text-foreground ring-2 ring-inset ring-edge',
        tone === 'danger' && 'bg-destructive text-ink',
        className,
      )}
      {...rest}
    >
      {children as ReactNode}
    </motion.button>
  );
});

/* ---------- Compteur à chiffres qui défilent ---------- */
function Digit({ d, reduce }: { d: number; reduce: boolean }) {
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden align-top" aria-hidden="true">
      <motion.span
        className="absolute inset-x-0 top-0 flex flex-col"
        initial={false}
        animate={{ y: `${-d * 10}%` }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
      >
        {Array.from({ length: 10 }, (_, i) => <span key={i} className="h-[1em] leading-[1em] text-center">{i}</span>)}
      </motion.span>
    </span>
  );
}
export function RollingNumber({ value, className }: { value: number; className?: string }) {
  const reduce = !!useReducedMotion();
  const digits = String(Math.max(0, Math.round(value))).split('').map(Number);
  return (
    <span className={cn('inline-flex leading-none num', className)} role="status" aria-live="polite">
      <span className="sr-only">{value}</span>
      {digits.map((d, i) => <Digit key={digits.length - i} d={d} reduce={reduce} />)}
    </span>
  );
}

/* ---------- Maintenir pour confirmer (abandon, remise à zéro) ---------- */
export function HoldButton({ label, onConfirm, ms = 900, className }: { label: string; onConfirm: () => void; ms?: number; className?: string }) {
  const controls = useAnimationControls();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = useState(false);
  const start = () => {
    setHolding(true);
    void controls.start({ scaleX: 1, transition: { duration: ms / 1000, ease: 'linear' } });
    timer.current = setTimeout(() => { setHolding(false); controls.set({ scaleX: 0 }); onConfirm(); }, ms);
  };
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null; setHolding(false);
    void controls.start({ scaleX: 0, transition: { duration: 0.2 } });
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      transition={SPRING}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); onConfirm(); } }}
      onContextMenu={e => e.preventDefault()}
      className={cn('relative w-full min-h-16 overflow-hidden rounded-2xl text-[18px] font-extrabold text-foreground ring-2 ring-inset ring-edge select-none [-webkit-touch-callout:none]', className)}
      aria-label={`${label} (maintenir le bouton)`}
    >
      <motion.span aria-hidden="true" className="absolute inset-0 origin-left bg-destructive" initial={{ scaleX: 0 }} animate={controls} />
      <span className={cn('relative', holding && 'text-ink')}>{holding ? 'Maintiens…' : label}</span>
    </motion.button>
  );
}

/* ---------- Barre d'avancement fine ---------- */
export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-1 w-full overflow-hidden rounded-full bg-s3">
      <motion.div className="h-full origin-left rounded-full bg-accent" initial={false} animate={{ scaleX: max ? value / max : 0 }} transition={SOFT} />
    </div>
  );
}

/* ---------- Vignette (transition partagée vers la fiche) ---------- */
export function Thumb({ id, src, size = 96, className }: { id: string; src?: string; size?: number; className?: string }) {
  if (!src) return <div className={cn('rounded-2xl bg-s2', className)} style={{ width: size, height: size }} />;
  return (
    <motion.img
      layoutId={`ex-img-${id}`}
      src={src}
      alt=""
      width={size}
      height={size}
      decoding="async"
      className={cn('rounded-2xl bg-[#dcecf6] object-cover', className)}
      style={{ width: size, height: size }}
      transition={SOFT}
    />
  );
}

/* ---------- Toast ---------- */
export function Toasts() {
  const { ui } = useApp();
  return (
    <div className="pointer-events-none fixed inset-x-4 top-[calc(env(safe-area-inset-top)+12px)] z-[80] flex justify-center" role="status" aria-live="polite">
      <AnimatePresence>
        {ui.toast && (
          <motion.div
            key={ui.toast.id}
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={SPRING}
            className="rounded-2xl bg-foreground px-4 py-3 text-center text-[16px] font-bold text-ink shadow-[0_8px_30px_rgb(0_0_0/0.4)]"
          >
            {ui.toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Bouton à bascule (gêne, technique, jours) ---------- */
export function Toggle({ on, bad, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean; bad?: boolean }) {
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      whileTap={{ scale: 0.95 }}
      transition={SPRING}
      className={cn(
        'min-h-13 rounded-xl px-4 text-[17px] font-bold ring-2 ring-inset',
        on ? (bad ? 'bg-destructive text-ink ring-destructive' : 'bg-foreground text-ink ring-foreground') : 'text-foreground ring-edge',
        className,
      )}
      {...(rest as HTMLMotionProps<'button'>)}
    >
      {children}
    </motion.button>
  );
}

export function SectionTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn('mt-8 mb-3 border-b-2 border-foreground pb-2 text-[14px] font-extrabold uppercase tracking-[0.08em]', className)}>{children}</h2>;
}
