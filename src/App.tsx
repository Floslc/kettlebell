// Coquille de l'app : écran courant avec transition, barre du bas (Tabs Fluid Functionalism), panneaux.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'motion/react';
import { House, Library as LibraryIcon, Settings2, Timer } from 'lucide-react';
import { setUI, started, useApp, type Tab } from '@/store';
import { Tabs, TabsItem } from '@/components/ui/tabs';
import { ShapeProvider } from '@/lib/shape-context';
import { Toasts } from '@/components/app/kit';
import { TimerOverlay } from '@/components/app/TimerOverlay';
import { ExerciseSheet } from '@/components/app/ExerciseSheet';
import { TestRunner } from '@/components/app/TestRunner';
import { Home } from '@/screens/Home';
import { Session } from '@/screens/Session';
import { Library } from '@/screens/Library';
import { Tests } from '@/screens/Tests';
import { Settings } from '@/screens/Settings';

const TABS: { id: Tab; label: string; icon: typeof House }[] = [
  { id: 'home', label: 'Accueil', icon: House },
  { id: 'library', label: 'Exercices', icon: LibraryIcon },
  { id: 'tests', label: 'Tests', icon: Timer },
  { id: 'settings', label: 'Réglages', icon: Settings2 },
];
const SCREENS: Record<Tab, () => React.ReactNode> = { home: Home, library: Library, tests: Tests, settings: Settings };

export default function App() {
  const { ui } = useApp();
  // Mode séance plein écran : lancé depuis l'accueil, sans barre d'onglets.
  const focus = !!ui.summary || (ui.session && started());
  const idx = TABS.findIndex(t => t.id === ui.tab);
  const prev = useRef(idx);
  const dir = idx >= prev.current ? 1 : -1;
  prev.current = idx;
  const Screen = SCREENS[ui.tab];
  // Démarrage à froid : l'écran courant est monté à la révélation de l'écran de lancement,
  // pour que l'accueil apparaisse en cascade au lieu de s'animer caché dessous.
  const [revealed, setRevealed] = useState(() => !(window as unknown as { __splashActive?: boolean }).__splashActive);
  useEffect(() => {
    if (revealed) return;
    const f = () => setRevealed(true);
    window.addEventListener('kb:reveal', f);
    return () => window.removeEventListener('kb:reveal', f);
  }, [revealed]);
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <main className={`mx-auto max-w-[640px] px-4 safe-top ${focus ? 'pb-[calc(env(safe-area-inset-bottom)+136px)]' : 'pb-[calc(env(safe-area-inset-bottom)+104px)]'}`}>
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <motion.div key={focus ? 'session' : ui.tab} custom={focus ? 1 : dir}
              variants={{ enter: (d: number) => ({ opacity: 0, x: 18 * d }), center: { opacity: 1, x: 0 }, exit: (d: number) => ({ opacity: 0, x: -18 * d }) }}
              initial="enter" animate="center" exit="exit" transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
              {!revealed ? null : focus ? <Session /> : <Screen />}
            </motion.div>
          </AnimatePresence>
        </main>
        {!focus && (
          /* Barre d'onglets flottante : pilule translucide, onglet actif en pastille */
          <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+10px)]" aria-label="Navigation">
            <ShapeProvider defaultShape="pill">
            <Tabs selectedIndex={idx} onSelect={i => { setUI({ tab: TABS[i].id, summary: ui.tab === TABS[i].id ? ui.summary : null }); window.scrollTo(0, 0); }}
              className="pointer-events-auto grid h-[66px] w-full max-w-[400px] grid-cols-4 rounded-full bg-[rgb(30_30_33/0.72)] p-1.5 shadow-[0_10px_40px_rgb(0_0_0/0.55)] ring-1 ring-white/10 backdrop-blur-xl backdrop-saturate-150">
              {TABS.map((t, i) => <TabsItem key={t.id} index={i} label={t.label} icon={t.icon} className="h-[54px] flex-col justify-center gap-1 rounded-full px-0 [&_span]:text-[11px] [&_span]:leading-none" />)}
            </Tabs>
            </ShapeProvider>
          </nav>
        )}
        <TimerOverlay />
        <ExerciseSheet />
        <TestRunner />
        <Toasts />
      </LayoutGroup>
    </MotionConfig>
  );
}
