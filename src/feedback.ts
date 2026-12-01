// Son, vibration, flash et écran allumé : mêmes signaux que la version vanilla.
import { getS } from './store';

let actx: AudioContext | null = null;
export function unlockAudio() {
  try {
    if (!actx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!C) return;
      actx = new C();
      const src = actx.createBufferSource(); src.buffer = actx.createBuffer(1, 1, 22050); src.connect(actx.destination); src.start(0);
    }
    if (actx.state === 'suspended') void actx.resume();
  } catch { /* audio indisponible */ }
}
function tone(freq: number, dur: number, at = 0, vol = 0.3) {
  if (!actx || !getS().settings.sound) return;
  try {
    const t = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
  } catch { /* ignore */ }
}
const vibrate = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* iOS : non supporté */ } };
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function flash() {
  if (reduced()) return;
  const el = document.createElement('div');
  el.className = 'kb-flash';
  document.body.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}
export function signal(kind: 'end' | 'phase' | 'tick') {
  if (kind === 'end') { tone(880, 0.18); tone(880, 0.18, 0.25); tone(1320, 0.4, 0.5); vibrate([250, 120, 250, 120, 400]); flash(); }
  else if (kind === 'phase') { tone(1046, 0.25); vibrate(200); flash(); }
  else tone(660, 0.07, 0, 0.18);
}

let wakeLock: WakeLockSentinel | null = null;
export async function keepAwake(on: boolean) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* non supporté */ }
}
