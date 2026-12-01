// Utilitaires de dates et de formats, identiques à la version précédente.
export const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseIso = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseIso(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a: string, b: string) => Math.round((parseIso(b).getTime() - parseIso(a).getTime()) / 864e5);
export const clock = (s: number) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
export const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
export const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
export const fmtNum = (n: number) => Math.round(n).toLocaleString('fr-FR');
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const DAY_SHORT: Record<number, string> = { 0: 'D', 1: 'L', 2: 'M', 3: 'M', 4: 'J', 5: 'V', 6: 'S' };
export const weekStart = (s: string) => { const d = parseIso(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
export const longDate = (s: string) => { const d = parseIso(s); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const shortDate = (s: string) => { const d = parseIso(s); return `${d.getDate()}/${pad(d.getMonth() + 1)}`; };
export const FEEL = ['Épuisé', 'Dur', 'Correct', 'Bien', 'Excellent'];
