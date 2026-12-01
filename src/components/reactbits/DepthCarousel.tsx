/*
 * Source : React Bits, « Depth Carousel » (https://reactbits.dev/components/depth-carousel)
 * Copyright (c) 2026 David Haz. Licence MIT + Commons Clause (voir README) :
 * utilisé ici comme partie de l'application, jamais redistribué seul.
 *
 * Adaptations pour l'app :
 * - contenu de carte libre (renderCard) au lieu d'une simple image ;
 * - index piloté de l'extérieur (index / onIndexChange) : le bouton « Fait » fait avancer ;
 * - pas de boucle, pas de molette, pas d'autoplay, pas de flèches ni de points ;
 * - assombrissement des cartes du fond par un voile (opacity) plutôt que par un filtre CSS
 *   recalculé à chaque image : beaucoup moins coûteux sur iPhone ; flou optionnel ;
 * - mise à l'échelle calculée sans la marge réservée aux flèches ;
 * - un glissement fait avancer ou reculer d'une carte au plus.
 */
import { useCallback, useEffect, useRef, type ReactNode, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import gsap from 'gsap';

export interface DepthCarouselProps {
  count: number;
  index: number;
  onIndexChange: (index: number) => void;
  renderCard: (i: number, active: boolean) => ReactNode;
  cardWidth?: number;
  cardHeight?: number;
  radius?: number;
  tint?: string;
  depth?: number;
  spread?: number;
  tilt?: number;
  perspective?: number;
  visibleCards?: number;
  falloff?: number;
  blur?: number;
  duration?: number;
  ease?: string;
  label?: string;
  className?: string;
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

export default function DepthCarousel({
  count, index, onIndexChange, renderCard,
  cardWidth = 300, cardHeight = 420, radius = 28, tint = '#000000',
  depth = 150, spread = 18, tilt = 0, perspective = 1100, visibleCards = 3,
  falloff = 0.24, blur = 0, duration = 380, ease = 'power3.out', label = 'Carrousel', className = '',
}: DepthCarouselProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const overlayRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const posRef = useRef(index);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const scaleRef = useRef(1);
  const dragRef = useRef<{ x: number; startPos: number; lastX: number; lastT: number; v: number; moved: boolean; id: number } | null>(null);
  const reducedRef = useRef(false);
  const cfg = useRef({ count, depth, spread, tilt, visibleCards, falloff, blur, duration, ease, cardWidth });
  cfg.current = { count, depth, spread, tilt, visibleCards, falloff, blur, duration, ease, cardWidth };

  const layout = useCallback((pos: number) => {
    const c = cfg.current, sc = scaleRef.current;
    for (let i = 0; i < c.count; i++) {
      const el = cardRefs.current[i];
      if (!el) continue;
      const d = i - pos;
      const back = Math.max(0, d);
      const shown = Math.abs(d) <= c.visibleCards + 0.5;
      const tz = -c.depth * d, tx = c.spread * d, ry = c.tilt * clamp(d, 0, 1);
      let opacity = d < 0 ? Math.max(0, 1 + d) : 1;
      if (!shown) opacity = 0;
      el.style.transform = `translate(-50%, -50%) scale(${sc}) translateX(${tx.toFixed(2)}px) translateZ(${tz.toFixed(2)}px) rotateY(${ry.toFixed(3)}deg)`;
      el.style.opacity = opacity.toFixed(3);
      el.style.filter = c.blur > 0 && back > 0.01 ? `blur(${Math.min(c.blur, (back / Math.max(1, c.visibleCards)) * c.blur).toFixed(2)}px)` : 'none';
      el.style.zIndex = String(Math.round(2000 - d * 20));
      el.style.pointerEvents = shown && opacity > 0.05 ? 'auto' : 'none';
      const ov = overlayRefs.current[i];
      if (ov) ov.style.opacity = clamp(back * c.falloff * 1.6, 0, 0.88).toFixed(3);
    }
  }, []);

  const tweenTo = useCallback((target: number, animate: boolean) => {
    tweenRef.current?.kill();
    const proxy = { p: posRef.current };
    tweenRef.current = gsap.to(proxy, {
      p: target,
      duration: animate && !reducedRef.current ? cfg.current.duration / 1000 : 0,
      ease: cfg.current.ease,
      onUpdate: () => { posRef.current = proxy.p; layout(proxy.p); },
      onComplete: () => { posRef.current = target; layout(target); },
    });
  }, [layout]);

  // L'index vient de l'extérieur (bouton Fait, glisser) : on anime jusqu'à lui.
  useEffect(() => { tweenTo(clamp(index, 0, Math.max(0, count - 1)), true); }, [index, count, tweenTo]);

  useEffect(() => {
    reducedRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = rootRef.current; if (!root) return;
    const ro = new ResizeObserver(entries => {
      const w = entries[0].contentRect.width, c = cfg.current;
      scaleRef.current = clamp(w / (c.cardWidth + Math.abs(c.spread) * 2 + 24), 0.5, 1);
      layout(posRef.current);
    });
    ro.observe(root);
    return () => { ro.disconnect(); tweenRef.current?.kill(); };
  }, [layout]);

  useEffect(() => { layout(posRef.current); }, [layout, depth, spread, tilt, visibleCards, falloff, blur, cardWidth, cardHeight, count]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (count < 2) return;
    tweenRef.current?.kill();
    dragRef.current = { x: e.clientX, startPos: posRef.current, lastX: e.clientX, lastT: performance.now(), v: 0, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current; if (!drag) return;
    const stepPx = Math.max(cfg.current.cardWidth * 0.55 * scaleRef.current, 40);
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; rootRef.current?.setPointerCapture(drag.id); }
    if (!drag.moved) return;
    const now = performance.now();
    drag.v = (e.clientX - drag.lastX) / Math.max(now - drag.lastT, 1);
    drag.lastX = e.clientX; drag.lastT = now;
    posRef.current = clamp(drag.startPos - dx / stepPx, -0.35, count - 0.65);
    layout(posRef.current);
  };
  const onPointerEnd = () => {
    const drag = dragRef.current; dragRef.current = null;
    if (!drag || !drag.moved) return;
    const stepPx = Math.max(cfg.current.cardWidth * 0.55 * scaleRef.current, 40);
    // Adapté : une carte au plus par geste (plus prévisible pendant la séance).
    const projected = Math.round(posRef.current - (drag.v * 160) / stepPx);
    const next = clamp(clamp(projected, index - 1, index + 1), 0, count - 1);
    if (next === index) tweenTo(next, true); else onIndexChange(next);
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft' && index > 0) { e.preventDefault(); onIndexChange(index - 1); }
    if (e.key === 'ArrowRight' && index < count - 1) { e.preventDefault(); onIndexChange(index + 1); }
  };

  return (
    <div
      ref={rootRef}
      className={`relative flex h-full w-full touch-pan-y select-none items-center justify-center outline-none [perspective-origin:50%_45%] focus-visible:rounded-[28px] focus-visible:outline-2 focus-visible:outline-accent ${className}`}
      style={{ perspective: `${perspective}px` }}
      role="group" aria-roledescription="carrousel" aria-label={label} tabIndex={0}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onKeyDown={onKeyDown}
    >
      <div className="absolute inset-0 [transform-style:preserve-3d]">
        {Array.from({ length: count }, (_, i) => (
          <div key={i}
            ref={el => { cardRefs.current[i] = el; }}
            className="absolute top-1/2 left-1/2 overflow-hidden bg-s1 shadow-[0_24px_48px_-18px_rgba(0,0,0,0.75)] [transform:translate(-50%,-50%)] [will-change:transform,opacity]"
            style={{ width: cardWidth, height: cardHeight, borderRadius: radius }}
            aria-roledescription="diapositive" aria-label={`${i + 1} sur ${count}`} aria-hidden={i !== index}
            onClick={() => { if (!dragRef.current?.moved && i !== index) onIndexChange(i); }}
          >
            {renderCard(i, i === index)}
            <span ref={el => { overlayRefs.current[i] = el; }} className="pointer-events-none absolute inset-0 opacity-0" style={{ background: tint }} />
          </div>
        ))}
      </div>
    </div>
  );
}
