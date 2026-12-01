// Fond d'ambiance du haut de l'accueil et de l'écran de fin : vagues Gradient Waves (React Bits),
// très sombres et discrètes, ou un dégradé fixe si le fond animé est coupé dans Réglages.
import { useReducedMotion } from 'motion/react';
import GradientWaves from '@/components/reactbits/GradientWaves';
import { useApp } from '@/store';

export function Ambient({ height = 420 }: { height?: number }) {
  const { S } = useApp();
  const reduce = useReducedMotion();
  const animated = S.settings.animatedBg !== false;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute -right-4 -left-4 z-0 overflow-hidden"
      style={{ height, top: 'calc(-1 * (env(safe-area-inset-top) + 16px))', maskImage: 'linear-gradient(to bottom, #000 45%, transparent)', WebkitMaskImage: 'linear-gradient(to bottom, #000 45%, transparent)' }}>
      {animated ? (
        <GradientWaves
          className="absolute inset-0"
          horizonColor="#121c00" waveColor="#5f7d12" crestColor="#d6ff3d" backgroundColor="#000000"
          speed={0.22} amplitude={2.2} waveScale={0.6} turbulence={14} swell={20} tilt={38} height={4.2}
          brightness={0.85} opacity={0.9} grain={0} sheen={0}
          quality="low" dpr={0.5} maxFps={30} intro={false}
          mouseInteraction={false} swellOnClick={false} paused={!!reduce}
        />
      ) : (
        <div className="absolute inset-0" style={{ background: 'radial-gradient(120% 70% at 20% 0%, rgb(214 255 61 / 0.16), transparent 70%)' }} />
      )}
    </div>
  );
}
