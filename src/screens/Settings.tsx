// Réglages : poids, jours, semaine, son, niveaux, déblocages, sauvegarde, crédits et licences, remise à zéro.
import { useRef } from 'react';
import { P } from '@/data';
import { TS, defaultState, mainSessions, normalize, rxLabel, setWeight, trackName } from '@/engine/engine';
import { DAYS, DAY_ORDER, DAY_SHORT, iso, shortDate } from '@/engine/util';
import { commit, getS, replaceState, setUI, toast, useApp } from '@/store';
import { stopTimer } from '@/timer';
import { Switch } from '@/components/ui/switch';
import { BigButton, HoldButton, SectionTitle, Toggle } from '@/components/app/kit';

const selectCls = 'min-h-14 w-full appearance-none rounded-xl bg-s1 px-3.5 text-[17px] ring-2 ring-inset ring-edge';
const label = 'mb-2.5 block text-[13px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase';

async function exportData() {
  const json = JSON.stringify(getS(), null, 2), name = `kettlebell-${iso()}.json`;
  try {
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if ((e as Error)?.name === 'AbortError') return; }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function Settings() {
  const { S } = useApp();
  const st = S.settings, auto = Math.floor(mainSessions(S).length / P.sessionsPerWeek) + 1;
  const file = useRef<HTMLInputElement>(null);
  const onImport = (f: File) => {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(String(r.result));
        if (!data || !Array.isArray(data.sessions) || !data.settings) throw new Error('format');
        replaceState(normalize(data)); setUI({ summary: null, form: null }); toast('Données importées.');
      } catch { toast('Fichier invalide : rien n’a été modifié.'); }
    };
    r.readAsText(f);
  };
  return (
    <div className="pb-6">
      <header className="mb-2"><h1 className="text-[42px] leading-[1.02] font-extrabold tracking-[-0.025em]">Réglages</h1></header>

      <div className="my-5"><label htmlFor="kbw" className={label}>Poids du kettlebell</label>
        <select id="kbw" className={selectCls} value={st.kbWeight} onChange={e => {
          let n = 0; const w = +e.target.value;
          commit(S => { n = setWeight(S, w); });
          if (n) toast(`${w} kg : ${n} exercice${n > 1 ? 's' : ''} plafonné${n > 1 ? 's' : ''} repart${n > 1 ? 'ent' : ''} plus bas.`);
        }}>{P.weights.map(w => <option key={w} value={w}>{w} kg</option>)}</select>
        <p className="mt-2 text-[14px] text-muted-foreground">En passant à un poids supérieur, les exercices plafonnés repartent à un niveau plus bas.</p>
      </div>

      <div className="my-5"><span className={label}>Jours d'entraînement prévus</span>
        <div className="grid grid-cols-7 gap-1.5">
          {DAY_ORDER.map(d => <Toggle key={d} on={st.days.includes(d)} aria-label={DAYS[d]} className="px-0" onClick={() => commit(S => { const a = S.settings.days; S.settings.days = a.includes(d) ? a.filter(x => x !== d) : [...a, d]; })}>{DAY_SHORT[d]}</Toggle>)}
        </div>
        <p className="mt-2 text-[14px] text-muted-foreground">Indicatif : tu peux t'entraîner n'importe quel jour. Les séances s'enchaînent dans un ordre fixe qui équilibre les accents.</p>
      </div>

      <div className="my-5"><label htmlFor="wk" className={label}>Semaine du programme</label>
        <select id="wk" className={selectCls} value={st.weekOverride ?? ''} onChange={e => commit(S => { S.settings.weekOverride = e.target.value ? +e.target.value : null; })}>
          <option value="">Automatique (semaine {auto})</option>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>Semaine {i + 1}</option>)}
        </select>
      </div>

      <div className="my-5 rounded-2xl bg-s1 px-4 py-3">
        <Switch label="Son en fin de minuteur" checked={st.sound} onToggle={() => commit(S => { S.settings.sound = !S.settings.sound; })} className="min-h-12 w-full justify-between text-[17px]" />
        <p className="mt-1 text-[14px] text-muted-foreground">Sur iPhone, le bouton silencieux coupe aussi le son, et Safari ne permet pas la vibration : un flash visuel la remplace.</p>
      </div>

      <div className="my-5 rounded-2xl bg-s1 px-4 py-3">
        <Switch label="Fond animé" checked={st.animatedBg !== false} onToggle={() => commit(S => { S.settings.animatedBg = S.settings.animatedBg === false; })} className="min-h-12 w-full justify-between text-[17px]" />
        <p className="mt-1 text-[14px] text-muted-foreground">Les vagues en haut de l’accueil et du récap. Coupe-les si l’iPhone chauffe : un dégradé fixe les remplace.</p>
      </div>

      <SectionTitle>Niveaux actuels</SectionTitle>
      {Object.keys(P.tracks).map(id => {
        const tr = P.tracks[id], ts = TS(S, id), lv = Math.min(ts.level, tr.levels.length - 1);
        const bump = (d: number) => commit(S => {
          const t = TS(S, id); t.level = Math.max(0, Math.min(tr.levels.length - 1, t.level + d));
          Object.assign(t, { streak: 0, fails: 0, painStreak: 0, since: iso(), capped: false });
          S.proposals = S.proposals.filter(p => p.track !== id);
        });
        return (
          <div key={id} className="flex items-center justify-between gap-3 border-b border-border py-2.5">
            <div><strong>{trackName(id)}</strong><small className="block text-[13px] text-muted-foreground">{rxLabel(tr.levels[lv])} · niveau {lv + 1}/{tr.levels.length}{ts.capped ? ' · plafonné' : ''}</small></div>
            <div className="flex gap-1.5">
              <BigButton size="md" className="!w-12 !px-0 text-[24px]" onClick={() => bump(-1)} aria-label={`${trackName(id)} : niveau inférieur`}>−</BigButton>
              <BigButton size="md" className="!w-12 !px-0 text-[24px]" onClick={() => bump(1)} aria-label={`${trackName(id)} : niveau supérieur`}>+</BigButton>
            </div>
          </div>
        );
      })}

      <SectionTitle>Déblocages</SectionTitle>
      {Object.entries(P.unlocks).map(([id, u]) => <p key={id} className="my-1.5 text-[14px] text-muted-foreground">{S.unlocked[id] ? `Acquis le ${shortDate(S.unlocked[id])}` : 'Pas encore'} : {String(u.label).split(' :')[0]}</p>)}

      <SectionTitle>Sauvegarde</SectionTitle>
      <p className="text-[14px] text-muted-foreground">Tes données restent uniquement sur ce téléphone. Exporte-les régulièrement.</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <BigButton onClick={() => void exportData()}>Exporter</BigButton>
        <BigButton onClick={() => file.current?.click()}>Importer</BigButton>
      </div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ''; }} />

      <SectionTitle>Crédits</SectionTitle>
      <div className="grid gap-2 text-[14px] text-muted-foreground">
        <p>Illustrations et données d’exercices : Exercise data by <a className="text-accent underline underline-offset-3" href="https://repdb.co" target="_blank" rel="noopener">RepDB (repdb.co)</a>. Images © RepDB, licence Free Tier, utilisées dans l’app uniquement.</p>
        <p>Schémas open book, respiration et poignets : dessins originaux de l’app.</p>
        <p>Composants : Fluid Functionalism (MIT), Magic UI (MIT), React Bits Depth Carousel et Gradient Waves (MIT + Commons Clause), shadcn/ui (MIT), Radix UI (MIT), Motion (MIT), GSAP (licence standard gratuite), canvas-confetti (ISC), Lucide (ISC), class-variance-authority (Apache 2.0). Police Archivo (SIL OFL 1.1). Détail dans le README.</p>
      </div>

      <SectionTitle>Remise à zéro</SectionTitle>
      <HoldButton label="Tout effacer" onConfirm={() => { stopTimer(); replaceState(defaultState()); setUI({ summary: null, form: null, letter: null, back: 0 }); toast('Données effacées.'); }} />
      <p className="mt-6 text-center text-[13px] text-muted-foreground">{P.title} · données v{S.v}</p>
    </div>
  );
}
