import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { unlockAudio } from './feedback';

registerSW({ immediate: true });
document.addEventListener('touchstart', unlockAudio, { passive: true });
document.addEventListener('click', unlockAudio);

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// L'écran de lancement s'efface dès que l'accueil est peint (deux images plus tard).
requestAnimationFrame(() => requestAnimationFrame(() => (window as unknown as { __hideSplash?: () => void }).__hideSplash?.()));
