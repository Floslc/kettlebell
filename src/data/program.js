/*
 * program.js — le programme d'entraînement, déclaré uniquement sous forme de données.
 * app.js ne contient aucune règle d'entraînement : modifie ce fichier pour changer
 * les exercices, les niveaux, les séances, les tests ou les règles de progression.
 *
 * Prescriptions (rx) :
 *   { type:'sets',   sets, reps, rest, perSide?, note? }  séries x reps (rest en secondes)
 *   { type:'time',   sets, secs, rest, perSide?, note? }  séries en durée
 *   { type:'ladder', ladders, top, rest }                 échelle 1-2-..-top, répétée `ladders` fois
 *   { type:'emom',   minutes, reps, note? }               `reps` au début de chaque minute
 *
 * Séances : accent = nom court affiché sous le titre (« Semaine 2 · accent hanches & tirage »).
 *   Les lettres A, B, C ne servent qu'à l'enchaînement interne et ne sont jamais affichées.
 *
 * Exercices : repSecs (optionnel) = secondes par rep pour estimer la durée de séance (3,5 s par défaut).
 *
 * Emplacements dans une séance (slots) :
 *   { track:'id' }             exercice qui progresse : la prescription vient de son niveau actuel
 *   { ex:'id', rx:{...} }      prescription fixe, sans progression
 *   { ex:'id', simple:'2 x 10' } case unique à cocher (échauffement, retour au calme)
 *   { test:'id' }              test chronométré intégré à la séance
 *   Options : weeks:[8] (seulement ces semaines), skipWeeks:[8], requires:'idDeblocage',
 *             replaceIf:{ unlock, ex, track } (remplacé une fois le déblocage obtenu)
 */

// Petits raccourcis pour écrire les prescriptions
const S = (sets, reps, rest, extra = {}) => ({ type: 'sets', sets, reps, rest, ...extra });
const T = (sets, secs, rest, extra = {}) => ({ type: 'time', sets, secs, rest, ...extra });
const L = (ladders, top, rest = 90) => ({ type: 'ladder', ladders, top, rest });
const E = (minutes, reps, extra = {}) => ({ type: 'emom', minutes, reps, ...extra });
const PS = { perSide: true };

const WARMUP_BASE = [
  { ex: 'halo', simple: '2 x 5 par sens' },
  { ex: 'prying', simple: '2 x 20 s' },
  { ex: 'bridge', simple: '2 x 10' },
  { ex: 'openbook', simple: '5 par côté' },
  { ex: 'birddog', simple: '5 par côté' },
  { ex: 'wrists', simple: '30 s' },
];
const WARMUP_PLUS = [...WARMUP_BASE, { ex: 'deadlift', simple: '1 x 8, léger et contrôlé' }];

const GETUP_TECH = {
  ex: 'getup',
  rx: S(5, 1, 0, { perSide: true, note: 'à vide, alterner G / D' }),
  replaceIf: { unlock: 'getupLoad', ex: 'getup_load', track: 'getup_load' },
};
const GETUP_COOL = { ex: 'getup', rx: S(3, 1, 0, { perSide: true, note: 'à vide' }) };
const BREATH = { ex: 'breath', simple: '2 min' };

window.PROGRAM = {
  version: 1,
  title: 'Kettlebell, 8 semaines',
  defaults: { kbWeight: 16, weightStep: 4, days: [1, 3, 5] }, // jours : 0 = dimanche
  weights: [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 44, 48],
  rotation: ['A', 'B', 'C'],
  sessionsPerWeek: 3, // 3 séances = semaine tenue, et 3 séances = 1 semaine de programme
  totalWeeks: 8,

  rules: {
    successesToProgress: 2,      // toutes les séries validées, technique propre, 2 séances de suite
    stallDaysBeforeDeload: 14,   // bloqué 2 semaines sur un niveau -> proposer de redescendre
    minFailsBeforeDeload: 2,
    painStreakBeforeDeload: 2,   // gêne signalée 2 séances de suite -> proposer de redescendre
  },

  painZones: [
    { id: 'dos', label: 'Dos' },
    { id: 'poignetD', label: 'Poignet droit' },
    { id: 'poignetG', label: 'Poignet gauche' },
  ],

  getupCounter: { ex: 'getup', target: 100 },

  goal: {
    title: 'Simple & Sinister',
    text: '100 swings à une main en 5 min, puis 10 get-ups en 10 min.',
    test: 'ss',
  },

  blocks: [
    { id: 'warmup', label: 'Échauffement', hint: '5 à 10 min' },
    { id: 'technique', label: 'Technique', hint: 'léger et propre' },
    { id: 'main', label: 'Travail principal', hint: '' },
    { id: 'cooldown', label: 'Retour au calme', hint: 'optionnel' },
  ],

  // loaded : compte dans le volume (reps x poids). pain : zones qui gèlent la progression.
  exercises: {
    halo:       { name: 'Halo', cue: 'KB tenu à l’envers par les cornes, tourne lentement autour de la tête. Abdos serrés, bassin fixe.' },
    prying:     { name: 'Prying goblet squat', cue: 'En bas du squat, coudes contre les genoux : écarte doucement et respire. Dos long.' },
    bridge:     { name: 'Hip bridge', cue: 'Sur le dos, pousse dans les talons, serre les fessiers en haut. Pas de cambrure.' },
    openbook:   { name: 'Open book', cue: 'Sur le côté, genoux pliés : ouvre le bras du dessus vers l’arrière, suis la main des yeux.' },
    birddog:    { name: 'Bird dog', cue: 'À quatre pattes, bras et jambe opposés tendus. Dos immobile comme un plateau.' },
    wrists:     { name: 'Mobilité poignets', cue: 'Cercles lents dans les deux sens, puis étirement doux des doigts. Insiste à droite.' },
    hikepass:   { name: 'Hike pass', cue: 'Passe le KB entre les jambes vers l’arrière, dos plat. Les hanches reculent, pas de squat.', pain: ['dos'], loaded: true },
    deadlift:   { name: 'Deadlift', cue: 'Hanches en arrière, dos neutre, KB entre les pieds. Pousse le sol, serre les fessiers en haut.', pain: ['dos'], loaded: true },
    goblet:     { name: 'Goblet squat', cue: 'KB contre la poitrine, coudes dessous. Descends entre les genoux, buste haut, talons au sol.', pain: ['dos'], loaded: true },
    row:        { name: 'Row unilatéral', cue: 'Main libre en appui, dos plat. Tire le coude vers la hanche, poignet droit, buste fixe.', pain: ['dos', 'poignet'], loaded: true },
    swing2:     { name: 'Swing à deux mains', cue: 'Les hanches poussent, pas de squat. Dos neutre, bras relâchés, KB à hauteur de poitrine max.', pain: ['dos'], loaded: true },
    swing1:     { name: 'Swing à une main', cue: 'Les hanches font le travail. Épaule rangée, ne laisse pas le buste tourner.', pain: ['dos', 'poignet'], loaded: true },
    press:      { name: 'Press', cue: 'Poignet droit, avant-bras vertical. Fessiers et abdos serrés, pas de cambrure.', pain: ['dos', 'poignet'], loaded: true },
    getup:      { repSecs: 45, name: 'Turkish get-up à vide', cue: 'Regarde le poing, bras verrouillé à la verticale. Chaque étape lente, sans élan.' },
    getup_load: { repSecs: 50, name: 'Turkish get-up chargé', cue: 'Bras verrouillé, poignet droit, regard sur le KB. Si le bras tremble, pose et reprends à vide.', pain: ['dos', 'poignet'], loaded: true },
    deadbug:    { name: 'Dead bug', cue: 'Bas du dos plaqué au sol. Tends bras et jambe opposés lentement, en expirant.' },
    sideplank:  { name: 'Planche latérale', cue: 'Coude sous l’épaule, corps aligné, hanches hautes. Respire calmement.' },
    suitcase:   { name: 'Suitcase carry', cue: 'KB d’une main, épaules à niveau. Ne penche pas, marche lentement, gainage tenu.', pain: ['poignet'], loaded: true },
    curl:       { name: 'Curl prise cornes', cue: 'KB tenu par les cornes, poignets neutres. Coudes collés, sans élan du dos.', pain: ['poignet'], loaded: true },
    breath:     { name: 'Respiration au sol', cue: 'Sur le dos, genoux pliés. Inspire par le ventre 4 s, expire 6 s.' },
  },

  // Niveaux de progression : on ajoute des séries, puis des reps, puis tempo / densité.
  // restartLevel : niveau de reprise quand tu passes au kettlebell plus lourd.
  tracks: {
    deadlift:  { ex: 'deadlift', levels: [S(3, 8, 60), S(4, 8, 60), S(5, 8, 60), S(5, 10, 60)] },
    swing:     { ex: 'swing2', levels: [S(5, 5, 60), S(6, 8, 60), S(8, 10, 60), S(10, 10, 75), S(10, 10, 60), E(10, 10), E(12, 10), E(15, 10)] },
    swing1:    { ex: 'swing1', levels: [S(4, 5, 60, PS), S(5, 5, 60, PS), S(5, 8, 60, PS), S(5, 10, 60, PS), E(10, 10, { note: 'alterner G / D chaque minute' })] },
    row:       { ex: 'row', restartLevel: 2, levels: [S(3, 8, 60, PS), S(3, 10, 60, PS), S(4, 8, 60, PS), S(4, 10, 60, PS), S(5, 10, 60, PS), S(5, 12, 60, PS), S(5, 12, 60, { perSide: true, note: 'descente en 3 s' })] },
    goblet:    { ex: 'goblet', restartLevel: 2, levels: [S(3, 5, 75), S(3, 8, 75), S(4, 8, 75), S(5, 8, 75), S(5, 10, 75), S(5, 12, 75), S(5, 12, 75, { note: 'pause 2 s en bas' })] },
    press_G:   { ex: 'press', side: 'G', restartLevel: 0, levels: [L(3, 2), L(3, 3), L(4, 3), L(5, 3), L(3, 4), L(4, 4), L(5, 4), L(3, 5), L(4, 5), L(5, 5)] },
    press_D:   { ex: 'press', side: 'D', restartLevel: 0, levels: [L(3, 2), L(3, 3), L(4, 3), L(5, 3), L(3, 4), L(4, 4), L(5, 4), L(3, 5), L(4, 5), L(5, 5)] },
    deadbug:   { ex: 'deadbug', levels: [S(3, 6, 45, PS), S(3, 8, 45, PS), S(3, 10, 45, PS), S(3, 12, 45, PS)] },
    sideplank: { ex: 'sideplank', levels: [T(2, 15, 30, PS), T(2, 20, 30, PS), T(2, 30, 30, PS), T(2, 40, 30, PS), T(3, 40, 30, PS), T(3, 45, 30, PS)] },
    suitcase:  { ex: 'suitcase', levels: [T(2, 20, 45, PS), T(3, 30, 45, PS), T(3, 40, 45, PS), T(3, 45, 45, PS), T(3, 60, 45, PS)] },
    curl:      { ex: 'curl', levels: [S(3, 10, 60), S(3, 12, 60), S(4, 10, 60), S(4, 12, 60), S(5, 12, 60)] },
    getup_load:{ ex: 'getup_load', levels: [S(3, 1, 0, { perSide: true, note: 'partiel jusqu’à assis' }), S(5, 1, 0, { perSide: true, note: 'partiel jusqu’à assis' }), S(3, 1, 0, { perSide: true, note: 'complet' }), S(5, 1, 0, { perSide: true, note: 'complet' })] },
  },

  unlocks: {
    getupLoad: { type: 'getupCumul', perSide: 100, label: 'Get-up chargé débloqué : 100 get-ups à vide par côté atteints.' },
    swing1: { type: 'trackLevel', track: 'swing', minLevel: 6, noPainZone: 'dos', noPainSessions: 2, label: 'Swing à une main débloqué : EMOM 10 min à deux mains validé, sans gêne au dos.' },
  },

  // Le signal d'achat s'affiche quand tous les exercices d'une ligne sont plafonnés.
  buySignals: [
    { id: 'press', tracks: ['press_G', 'press_D'], text: 'Press : 5 échelles de 1-2-3-4-5 validées des deux côtés. Fais le test de press, puis passe au palier suivant.' },
    { id: 'lower', tracks: ['goblet', 'row'], text: 'Goblet squat et row sont plafonnés : ton kettlebell est devenu trop léger pour eux.' },
  ],

  tests: {
    ss: { name: 'Simple & Sinister', kind: 'chrono', desc: '100 swings à une main (alterner les mains), repos libre, puis 10 get-ups en alternant.', parts: [{ label: '100 swings à une main', target: 300 }, { label: '10 get-ups', target: 600 }] },
    swing100: { name: '100 swings à deux mains', kind: 'chrono', desc: '10 x 10, pauses comprises dans le chrono. Objectif : moins de 5 min.', parts: [{ label: '100 swings à deux mains', target: 300 }] },
    getup10: { name: '10 get-ups à vide', kind: 'chrono', desc: '5 par côté en alternant, chaque étape propre. Objectif : moins de 10 min.', parts: [{ label: '10 get-ups à vide', target: 600, getups: 5 }] },
    press: { name: 'Test de press', kind: 'maxreps', desc: 'Press strict, reps max par côté. Arrête dès que le poignet ou le dos se relâchent.' },
  },

  phases: [
    {
      id: 1, name: 'Apprentissage', from: 1, to: 2, warmup: WARMUP_BASE,
      sessions: {
        A: { accent: 'hanches & tirage', focus: 'Charnière de hanche et tirage', technique: [{ ex: 'hikepass', rx: S(3, 5, 45) }], main: [{ track: 'deadlift' }, { track: 'swing' }, { track: 'row' }], cooldown: [GETUP_COOL, { track: 'sideplank' }] },
        B: { accent: 'squat & gainage', focus: 'Squat et gainage', technique: [{ ex: 'deadlift', rx: S(2, 5, 45, { note: 'descente lente' }) }], main: [{ track: 'deadlift' }, { track: 'goblet' }, { track: 'swing' }, { track: 'deadbug' }], cooldown: [GETUP_COOL] },
        C: { accent: 'get-up & porté', focus: 'Get-up et porté', technique: [{ ex: 'getup', rx: S(3, 1, 0, { perSide: true, note: 'partiel jusqu’à la main' }) }], main: [{ track: 'deadlift' }, { track: 'swing' }, { track: 'row' }, { track: 'suitcase' }], cooldown: [BREATH] },
      },
    },
    {
      id: 2, name: 'Construction', from: 3, to: 5, warmup: WARMUP_PLUS,
      sessions: {
        A: { accent: 'swing & tirage', focus: 'Swing et tirage', technique: [GETUP_TECH], main: [{ track: 'swing' }, { track: 'row' }], cooldown: [{ track: 'sideplank' }] },
        B: { accent: 'press & squat', focus: 'Press et squat', technique: [GETUP_TECH], main: [{ track: 'press_G' }, { track: 'press_D' }, { track: 'goblet' }, { ex: 'swing2', rx: S(5, 10, 60) }, { track: 'deadbug' }], cooldown: [BREATH] },
        C: { accent: 'corps complet & bras', focus: 'Corps complet et bras', technique: [GETUP_TECH], main: [{ ex: 'goblet', rx: S(3, 8, 75) }, { ex: 'row', rx: S(3, 10, 60, PS) }, { ex: 'swing2', rx: S(6, 10, 60) }, { track: 'suitcase' }, { track: 'curl' }], cooldown: [BREATH] },
      },
    },
    {
      id: 3, name: 'Densité', from: 6, to: null, warmup: WARMUP_PLUS,
      sessions: {
        A: { accent: 'swing en densité & tirage', focus: 'Swing en densité et tirage', technique: [GETUP_TECH], main: [{ track: 'swing', skipWeeks: [8] }, { test: 'swing100', weeks: [8] }, { track: 'swing1', requires: 'swing1' }, { track: 'row' }], cooldown: [{ track: 'sideplank' }] },
        B: { accent: 'press & squat', focus: 'Press et squat', technique: [GETUP_TECH], main: [{ track: 'press_G' }, { track: 'press_D' }, { track: 'goblet' }, { track: 'deadbug' }], cooldown: [BREATH] },
        C: { accent: 'volume & bras', focus: 'Volume et bras', technique: [GETUP_TECH], main: [{ ex: 'swing2', rx: S(10, 10, 45) }, { ex: 'goblet', rx: S(4, 10, 75) }, { ex: 'row', rx: S(4, 10, 60, PS) }, { track: 'suitcase' }, { track: 'curl' }], cooldown: [{ test: 'getup10', weeks: [8] }, BREATH] },
      },
    },
  ],

  // Séance libre pour les jours enchaînés : aucune progression, ménage le dos.
  recovery: {
    title: 'Récup active',
    accent: 'récup active',
    focus: 'Mobilité, gainage, get-ups à vide. Aucune progression.',
    warmup: WARMUP_BASE,
    technique: [{ ex: 'getup', rx: S(5, 1, 0, { perSide: true, note: 'à vide, alterner G / D' }) }],
    main: [{ ex: 'birddog', rx: S(2, 6, 30, PS) }, { ex: 'deadbug', rx: S(2, 8, 30, PS) }, { ex: 'sideplank', rx: T(2, 20, 30, PS) }],
    cooldown: [BREATH],
  },
};
