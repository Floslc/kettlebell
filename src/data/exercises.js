/*
 * exercises.js — fiches techniques des exercices (bibliothèque).
 * Séparé de program.js : program.js dit QUOI faire et combien, ce fichier montre COMMENT.
 * Les clés correspondent aux ids d'exercices de program.js.
 *
 * Une fiche se lit d'un coup d'œil en séance. Règles d'écriture :
 *   cues      : 3 repères clés max, 6 mots max, à l'impératif
 *   steps     : { t: nom de l'étape, s: une ligne de 8 mots max, d: version détaillée }
 *   mistakes  : { s: 5 mots max, d: version détaillée }
 *   muscles   : { main: [...], also: [...] } (affichés en pastilles)
 *   details   : { intro, forYou } texte long, replié par défaut
 *   images    : [départ, fin] affichées en grand et en alternance, ou une seule image
 *   imageNote : une ligne sous l'image quand elle diffère de ta version de l'exercice
 *   video     : recherche YouTube en anglais (jamais un id de vidéo)
 *   sameAs    : réutilise la fiche d'un autre exercice
 *
 * Images RepDB (img/exercises/repdb/) : © RepDB, usage dans l'app uniquement, voir NOTICE.md.
 * Schémas (img/exercises/diagrams/) : dessins géométriques originaux.
 */

(() => {
  const R = 'img/exercises/repdb/';
  const D = 'img/exercises/diagrams/';
  const pair = id => [`${R}${id}-start.webp`, `${R}${id}-peak.webp`];

  window.EXERCISE_GROUPS = [
    { label: 'Échauffement et mobilité', ids: ['halo', 'prying', 'bridge', 'openbook', 'birddog', 'wrists', 'breath'] },
    { label: 'Charnière de hanche et swing', ids: ['hikepass', 'deadlift', 'swing2', 'swing1'] },
    { label: 'Force', ids: ['goblet', 'row', 'press', 'curl'] },
    { label: 'Turkish get-up', ids: ['getup', 'getup_load'] },
    { label: 'Gainage et porté', ids: ['deadbug', 'sideplank', 'suitcase'] },
  ];

  window.EXERCISES = {
    /* ---------- Échauffement et mobilité ---------- */
    halo: {
      images: pair('kettlebell-halo'),
      cues: ['Abdos serrés', 'Bassin immobile', 'Tourne lentement'],
      steps: [
        { t: 'Prise', s: 'KB à l’envers, tenu par les cornes', d: 'Tiens le kettlebell à l’envers par les cornes, devant la poitrine, coudes près du corps.' },
        { t: 'Tour', s: 'Passe derrière la tête, près du crâne', d: 'Fais-le passer autour de la tête, le plus près possible du crâne, sans bouger le bassin.' },
        { t: 'Retour', s: 'Reviens devant, change de sens', d: 'Reviens devant la poitrine, puis repars dans l’autre sens.' },
      ],
      mistakes: [
        { s: 'Cambrer le bas du dos', d: 'Le bas du dos ne se creuse pas : abdos et fessiers serrés pendant tout le tour.' },
        { s: 'KB loin de la tête', d: 'Plus le kettlebell s’éloigne, plus il tire sur les épaules et le dos.' },
        { s: 'Aller trop vite', d: 'C’est un échauffement : tours lents et contrôlés.' },
      ],
      muscles: { main: ['Épaules'], also: ['Haut du dos', 'Abdos'] },
      details: {
        intro: 'Debout, pieds largeur de hanches, kettlebell tenu à l’envers par les cornes devant la poitrine.',
        forYou: 'Poignet droit : garde les poignets alignés avec les avant-bras, prise ferme sans crisper.',
      },
      video: 'kettlebell halo tutorial',
    },

    prying: {
      images: [`${R}goblet-squat-peak.webp`],
      imageNote: 'Position basse du goblet squat, que tu tiens.',
      cues: ['Coudes contre les genoux', 'Dos long', 'Respire lentement'],
      steps: [
        { t: 'Descends', s: 'En goblet squat, tout en bas', d: 'Descends en goblet squat jusqu’à la position basse confortable.' },
        { t: 'Écarte', s: 'Coudes écartent les genoux', d: 'Avec les coudes, pousse doucement les genoux vers l’extérieur pour ouvrir les hanches.' },
        { t: 'Bascule', s: 'Poids d’un pied sur l’autre', d: 'Transfère lentement le poids d’un pied sur l’autre, en restant en bas.' },
        { t: 'Remonte', s: 'Après 20 s, pousse le sol', d: 'Au bout de 20 secondes, remonte en poussant le sol.' },
      ],
      mistakes: [
        { s: 'Dos qui s’arrondit', d: 'Si le bas du dos s’arrondit, reste un peu plus haut.' },
        { s: 'Talons qui décollent', d: 'Les talons restent au sol ; écarte un peu les pieds si besoin.' },
        { s: 'Forcer dans la douleur', d: 'C’est un étirement actif : sensation d’ouverture, jamais de douleur.' },
      ],
      muscles: { main: ['Hanches', 'Adducteurs'], also: ['Chevilles', 'Haut du dos'] },
      details: {
        intro: 'Un étirement actif en bas du goblet squat, pour ouvrir hanches et chevilles avant la séance.',
        forYou: 'Dos : reste plus haut si le bas du dos s’arrondit.',
      },
      video: 'prying goblet squat Dan John',
    },

    bridge: {
      images: pair('glute-bridge'),
      cues: ['Pousse dans les talons', 'Serre les fessiers', 'Côtes basses'],
      steps: [
        { t: 'Place', s: 'Sur le dos, pieds près des fesses', d: 'Allongé sur le dos, genoux pliés, pieds à plat près des fesses, bras le long du corps.' },
        { t: 'Monte', s: 'Pousse les talons, hanches hautes', d: 'Pousse dans les talons pour monter les hanches jusqu’à l’alignement genoux, hanches, épaules.' },
        { t: 'Tiens', s: 'Une seconde, fessiers serrés', d: 'Marque une seconde en haut en serrant fort les fessiers.' },
        { t: 'Descends', s: 'Lentement, jusqu’au sol', d: 'Redescends lentement, en contrôlant.' },
      ],
      mistakes: [
        { s: 'Cambrer en haut', d: 'En haut, les côtes restent basses : c’est la hanche qui monte, pas le bas du dos qui se creuse.' },
        { s: 'Pousser avec les orteils', d: 'Le poids est dans les talons, sinon les cuisses travaillent à la place des fessiers.' },
        { s: 'Monter avec le dos', d: 'Si tu le sens dans les lombaires, monte moins haut et serre plus les fessiers.' },
      ],
      muscles: { main: ['Fessiers'], also: ['Ischios', 'Abdos'] },
      details: { forYou: 'Dos : monte seulement jusqu’à l’alignement genoux, hanches, épaules.' },
      video: 'glute bridge tutorial physiotherapist',
    },

    openbook: {
      images: [`${D}openbook.svg`],
      cues: ['Genoux serrés au sol', 'Suis la main', 'Ouvre sans forcer'],
      steps: [
        { t: 'Place', s: 'Sur le côté, genoux pliés à 90°', d: 'Allongé sur le côté, hanches et genoux pliés à 90°, genoux l’un sur l’autre.' },
        { t: 'Bras', s: 'Tendus devant toi, paumes jointes', d: 'Bras tendus devant toi à hauteur d’épaules, paumes l’une contre l’autre.' },
        { t: 'Ouvre', s: 'Bras du dessus vers l’arrière', d: 'Ouvre le bras du dessus vers l’arrière comme un livre, en suivant la main des yeux.' },
        { t: 'Reviens', s: 'Expire, puis reviens lentement', d: 'Expire pendant l’ouverture, marque un temps, puis reviens lentement.' },
      ],
      mistakes: [
        { s: 'Genoux qui se décollent', d: 'Les genoux restent l’un sur l’autre et au sol : c’est ce qui isole le haut du dos.' },
        { s: 'Tourner le bassin', d: 'Le bassin ne bouge pas, seule la cage thoracique tourne.' },
        { s: 'Forcer en bout de course', d: 'Va jusqu’où ça s’ouvre librement, sans pousser.' },
      ],
      muscles: { main: ['Haut du dos'], also: ['Pectoraux', 'Épaules'] },
      details: { forYou: 'Dos : c’est le haut du dos qui tourne, le bas du dos reste tranquille.' },
      video: 'open book thoracic rotation stretch',
    },

    birddog: {
      images: pair('bird-dog'),
      cues: ['Dos immobile', 'Bras et jambe opposés', 'Pousse loin'],
      steps: [
        { t: 'Place', s: 'À quatre pattes, dos plat', d: 'À quatre pattes, mains sous les épaules, genoux sous les hanches, dos plat.' },
        { t: 'Allonge', s: 'Bras et jambe opposés, tendus', d: 'Tends le bras et la jambe opposés, en poussant loin devant et loin derrière.' },
        { t: 'Tiens', s: 'Deux secondes, bassin bien à plat', d: 'Tiens deux secondes, le bassin reste parallèle au sol.' },
        { t: 'Change', s: 'Reviens, change de côté', d: 'Reviens lentement et change de côté.' },
      ],
      mistakes: [
        { s: 'Lever la jambe trop haut', d: 'La jambe monte à l’horizontale, pas plus : au-dessus, le dos se creuse.' },
        { s: 'Bassin qui tourne', d: 'Imagine un verre d’eau posé sur le bas du dos.' },
        { s: 'Dos qui se creuse', d: 'Le dos reste plat comme un plateau pendant tout le mouvement.' },
      ],
      muscles: { main: ['Lombaires', 'Abdos profonds'], also: ['Fessiers', 'Épaules'] },
      details: { forYou: 'Poignet droit : tu peux te mettre sur les poings fermés pour garder le poignet droit.' },
      video: 'bird dog exercise McGill',
    },

    wrists: {
      images: [`${D}wrists.svg`],
      cues: ['Cercles lents', 'Dans les deux sens', 'Jamais de douleur'],
      steps: [
        { t: 'Cercles', s: 'Poings fermés, dix tours par sens', d: 'Poings fermés, fais dix cercles lents dans un sens, puis dix dans l’autre.' },
        { t: 'Étire', s: 'Doigts tirés doucement vers toi', d: 'Bras tendu, tire doucement les doigts vers toi, paume vers l’avant puis vers le bas.' },
        { t: 'Côté droit', s: 'Insiste, toujours sans douleur', d: 'Insiste sur le poignet droit, toujours dans une amplitude sans douleur.' },
      ],
      mistakes: [
        { s: 'Aller trop vite', d: 'Les cercles sont lents pour mobiliser toute l’amplitude.' },
        { s: 'Forcer l’étirement', d: 'L’étirement reste doux : tu dois pouvoir le tenir en respirant.' },
        { s: 'Ignorer une douleur vive', d: 'Une gêne légère qui disparaît est normale, une douleur vive non.' },
      ],
      muscles: { main: ['Avant-bras'], also: ['Poignets'] },
      details: { forYou: 'Poignet droit : une douleur vive, arrête et coche la gêne en fin de séance.' },
      video: 'wrist mobility routine kettlebell',
    },

    breath: {
      images: [`${D}breath.svg`],
      cues: ['Inspire par le ventre', 'Expire plus long', 'Relâche les épaules'],
      steps: [
        { t: 'Place', s: 'Sur le dos, genoux pliés', d: 'Allongé sur le dos, genoux pliés, une main sur le ventre.' },
        { t: 'Inspire', s: '4 secondes, le ventre monte', d: 'Inspire par le nez pendant 4 secondes, le ventre monte sous la main.' },
        { t: 'Expire', s: '6 secondes, le ventre descend', d: 'Expire lentement pendant 6 secondes, le ventre redescend.' },
        { t: 'Répète', s: 'Deux minutes, au rythme du cercle', d: 'Répète pendant deux minutes. Le cercle du schéma suit ce rythme.' },
      ],
      mistakes: [
        { s: 'Gonfler la poitrine', d: 'La poitrine bouge peu, c’est le ventre qui monte.' },
        { s: 'Bloquer la respiration', d: 'Le souffle reste continu, sans pause forcée.' },
        { s: 'Compter trop vite', d: 'Suis le cercle plutôt que de compter.' },
      ],
      muscles: { main: ['Diaphragme'], also: ['Abdos profonds'] },
      details: { intro: 'Le schéma grandit pendant 4 secondes et rétrécit pendant 6 : respire avec lui.' },
      video: 'diaphragmatic breathing lying down tutorial',
    },

    /* ---------- Charnière de hanche et swing ---------- */
    hikepass: {
      images: [`${R}kettlebell-swing-start.webp`],
      imageNote: 'Position basse du swing : celle du hike pass.',
      cues: ['Hanches en arrière', 'Dos plat', 'Avant-bras contre les cuisses'],
      steps: [
        { t: 'Place', s: 'KB posé 30 cm devant toi', d: 'Pose le kettlebell environ 30 cm devant toi, pieds un peu plus larges que les hanches.' },
        { t: 'Bascule', s: 'Hanches en arrière, saisis-le', d: 'Recule les hanches, dos plat, et saisis la poignée à deux mains.' },
        { t: 'Passe', s: 'Lance-le en arrière, puis repose-le', d: 'Lance-le entre les jambes comme une passe de rugby, puis ramène-le et repose-le devant toi.' },
      ],
      mistakes: [
        { s: 'Plier trop les genoux', d: 'C’est une charnière de hanche, pas un squat : les genoux plient peu.' },
        { s: 'Dos qui s’arrondit', d: 'Le dos reste plat du début à la fin.' },
        { s: 'Passer sous les genoux', d: 'Le kettlebell passe haut entre les cuisses, avant-bras contre l’intérieur des cuisses.' },
      ],
      muscles: { main: ['Fessiers', 'Ischios'], also: ['Lombaires', 'Avant-bras'] },
      details: {
        intro: 'Le hike pass apprend le départ du swing : une passe arrière, sans balancer vers l’avant.',
        forYou: 'Dos : arrête si le bas du dos tire.',
      },
      video: 'kettlebell hike pass tutorial StrongFirst',
    },

    deadlift: {
      images: pair('kettlebell-deadlift'),
      cues: ['Hanches en arrière', 'Dos neutre', 'Pousse le sol'],
      steps: [
        { t: 'Place', s: 'KB entre les pieds, sous les chevilles', d: 'Kettlebell entre les pieds, à hauteur des chevilles, pieds largeur de hanches.' },
        { t: 'Descends', s: 'Hanches en arrière, dos plat', d: 'Recule les hanches, plie un peu les genoux, tibias presque verticaux, dos plat.' },
        { t: 'Saisis', s: 'Épaules basses, bras tendus', d: 'Saisis la poignée, épaules basses et rangées, bras tendus.' },
        { t: 'Monte', s: 'Pousse le sol, serre les fessiers', d: 'Pousse le sol avec les pieds et finis debout en serrant les fessiers.' },
      ],
      mistakes: [
        { s: 'Squatter le kettlebell', d: 'Ce sont les hanches qui reculent, pas les genoux qui plient.' },
        { s: 'Dos rond', d: 'Le dos reste neutre ; descends moins bas si besoin.' },
        { s: 'Tirer avec les bras', d: 'Les bras sont des crochets : ce sont les jambes et les hanches qui soulèvent.' },
      ],
      muscles: { main: ['Fessiers', 'Ischios', 'Lombaires'], also: ['Avant-bras', 'Quadriceps'] },
      details: { forYou: 'Dos : tu dois le sentir dans les fessiers et l’arrière des cuisses, pas dans le bas du dos.' },
      video: 'kettlebell deadlift tutorial StrongFirst',
    },

    swing2: {
      images: pair('kettlebell-swing'),
      cues: ['Pousse les hanches', 'Dos plat', 'Bras détendus'],
      steps: [
        { t: 'Hike', s: 'Lance-le entre les jambes, dos plat', d: 'Hanches en arrière, dos plat, saisis le kettlebell et lance-le entre tes jambes comme une passe de rugby. Avant-bras contre l’intérieur des cuisses.' },
        { t: 'Drive', s: 'Claque les hanches vers l’avant', d: 'Pousse les hanches vers l’avant d’un coup sec, serre fessiers et abdos, genoux tendus. C’est ce coup de hanches qui envoie le kettlebell.' },
        { t: 'Float', s: 'Il flotte, corps gainé, expire', d: 'Le kettlebell flotte jusqu’à hauteur de poitrine. Ton corps forme une planche debout. Expire fort.' },
        { t: 'Retour', s: 'Casse les hanches tardivement', d: 'Laisse-le retomber, attends le dernier moment pour recasser les hanches, avant-bras contre l’aine. Pour finir, repose-le devant toi comme au départ.' },
      ],
      mistakes: [
        { s: 'Squatter au lieu de basculer', d: 'Le swing n’est pas un squat : les hanches reculent, les genoux plient peu.' },
        { s: 'Lever avec les bras', d: 'Le kettlebell flotte, les bras ne le lèvent pas : ils restent relâchés comme des cordes.' },
        { s: 'Se cambrer en haut', d: 'Pas de cambrure en haut : finis gainé, debout et droit, sans te pencher en arrière.' },
      ],
      muscles: { main: ['Fessiers', 'Ischios'], also: ['Lombaires', 'Abdos', 'Quadriceps', 'Avant-bras'] },
      details: {
        intro: 'Kettlebell posé environ 30 cm devant toi, pieds un peu plus larges que les hanches.',
        forYou: 'Dos : si une douleur apparaît (pas juste de la fatigue), arrête les swings et reviens au deadlift pour la séance.',
      },
      video: 'kettlebell hardstyle swing tutorial StrongFirst',
    },

    swing1: {
      images: pair('one-arm-kettlebell-swing'),
      cues: ['Pousse les hanches', 'Épaule basse', 'Buste face avant'],
      steps: [
        { t: 'Hike', s: 'Une main, pouce vers l’arrière', d: 'Même hike qu’à deux mains, une seule main sur la poignée, pouce vers l’arrière en bas.' },
        { t: 'Drive', s: 'Claque les hanches, buste de face', d: 'Coup de hanches identique ; le buste reste de face, il ne tourne pas vers le kettlebell.' },
        { t: 'Float', s: 'Bras détendu, épaule basse', d: 'Le bras reste détendu, l’épaule rangée loin de l’oreille.' },
        { t: 'Retour', s: 'Casse les hanches tardivement', d: 'Laisse-le retomber et recasse les hanches au dernier moment.' },
      ],
      mistakes: [
        { s: 'Buste qui tourne', d: 'Le buste reste de face : c’est tout l’intérêt de la version à une main.' },
        { s: 'Épaule qui monte', d: 'L’épaule reste basse, rangée, même en haut du swing.' },
        { s: 'Tirer avec le bras', d: 'Comme à deux mains, ce sont les hanches qui envoient le kettlebell.' },
      ],
      muscles: { main: ['Fessiers', 'Ischios'], also: ['Obliques', 'Épaules', 'Avant-bras'] },
      details: { forYou: 'Débloqué seulement quand le swing à deux mains est maîtrisé. Poignet droit : arrête à la moindre gêne.' },
      video: 'one arm kettlebell swing tutorial StrongFirst',
    },

    /* ---------- Force ---------- */
    goblet: {
      images: pair('goblet-squat'),
      cues: ['Coudes sous le kettlebell', 'Buste haut', 'Talons au sol'],
      steps: [
        { t: 'Gaine', s: 'Inspire, serre les abdos', d: 'Inspire, serre les abdos, poitrine haute.' },
        { t: 'Descends', s: 'Entre les genoux, buste droit', d: 'Descends entre tes genoux, le buste reste droit, le kettlebell reste collé à toi.' },
        { t: 'En bas', s: 'Coudes dans les genoux', d: 'Coudes à l’intérieur des genoux, talons au sol, dos neutre. Marque un court temps d’arrêt.' },
        { t: 'Remonte', s: 'Pousse le sol, serre les fessiers', d: 'Pousse le sol avec les pieds, expire en haut et serre les fessiers.' },
      ],
      mistakes: [
        { s: 'Talons qui décollent', d: 'Les talons restent au sol : s’ils décollent, écarte un peu plus les pieds.' },
        { s: 'Genoux qui rentrent', d: 'Les genoux suivent la direction des pieds, ils ne rentrent pas vers l’intérieur.' },
        { s: 'Dos rond en bas', d: 'Le dos ne s’arrondit pas en bas : descends moins bas plutôt que de perdre la position.' },
      ],
      muscles: { main: ['Quadriceps', 'Fessiers'], also: ['Adducteurs', 'Abdos', 'Haut du dos'] },
      details: {
        intro: 'Kettlebell tenu par les cornes contre la poitrine, coudes sous le kettlebell, pieds largeur d’épaules légèrement ouverts.',
        forYou: 'Dos : garde le kettlebell collé à la poitrine, c’est lui qui t’aide à rester droit.',
      },
      video: 'kettlebell goblet squat tutorial Dan John',
    },

    row: {
      images: pair('one-arm-kettlebell-row'),
      imageNote: 'Un banc sur l’image : une chaise stable suffit.',
      cues: ['Dos plat', 'Coude vers la hanche', 'Poignet droit'],
      steps: [
        { t: 'Place', s: 'Main et genou en appui, dos plat', d: 'Une main et un genou en appui sur un support stable, dos plat, kettlebell sous l’épaule.' },
        { t: 'Tire', s: 'Coude vers la hanche', d: 'Tire le coude vers la hanche, pas vers le plafond.' },
        { t: 'Serre', s: 'Omoplate rentrée, une seconde', d: 'En haut, rapproche l’omoplate de la colonne et tiens une seconde.' },
        { t: 'Descends', s: 'Lentement, bras tendu', d: 'Redescends lentement jusqu’à bras tendu.' },
      ],
      mistakes: [
        { s: 'Tourner le buste', d: 'Les épaules restent parallèles au sol, le buste ne tourne pas pour aider.' },
        { s: 'Tirer avec le biceps', d: 'Pense coude, pas main : c’est le dos qui tire.' },
        { s: 'Poignet cassé', d: 'Le poignet reste droit, aligné avec l’avant-bras.' },
      ],
      muscles: { main: ['Grand dorsal', 'Rhomboïdes'], also: ['Biceps', 'Arrière d’épaule', 'Trapèzes'] },
      details: { forYou: 'Dos : appui stable obligatoire, dos plat. Poignet droit : prise ferme, poignet aligné.' },
      video: 'one arm kettlebell row tutorial',
    },

    press: {
      images: pair('one-arm-kettlebell-shoulder-press'),
      cues: ['Poignet droit', 'Fessiers serrés', 'Pas de cambrure'],
      steps: [
        { t: 'Rack', s: 'KB contre l’avant-bras, coude collé', d: 'Kettlebell en position rack : posé contre l’avant-bras, coude collé au corps, poignet droit.' },
        { t: 'Gaine', s: 'Fessiers et abdos serrés', d: 'Serre fessiers et abdos, comme pour une planche debout.' },
        { t: 'Pousse', s: 'Expire, pousse à la verticale', d: 'Expire et pousse vers le haut, avant-bras vertical, jusqu’à bras tendu, biceps près de l’oreille.' },
        { t: 'Descends', s: 'Contrôle jusqu’au rack', d: 'Redescends en contrôle jusqu’à la position rack.' },
      ],
      mistakes: [
        { s: 'Poignet cassé en arrière', d: 'Le poignet reste droit : le kettlebell repose sur l’avant-bras, pas sur la main.' },
        { s: 'Se cambrer pour pousser', d: 'Fessiers serrés, côtes basses : le bas du dos ne se creuse pas.' },
        { s: 'Coude qui part dehors', d: 'L’avant-bras reste vertical pendant toute la poussée.' },
      ],
      muscles: { main: ['Épaules'], also: ['Triceps', 'Trapèzes', 'Obliques'] },
      details: { forYou: 'Poignet droit : avant-bras vertical, poignet aligné. En cas de gêne, le côté droit reste à son niveau pendant que le gauche progresse.' },
      video: 'kettlebell strict press tutorial StrongFirst',
    },

    curl: {
      images: pair('kettlebell-curl'),
      imageNote: 'Prise par la poignée sur l’image : toi, par les cornes.',
      cues: ['Coudes collés', 'Poignets neutres', 'Sans élan'],
      steps: [
        { t: 'Prise', s: 'KB par les cornes, bras tendus', d: 'Tiens le kettlebell par les cornes, bras tendus devant les cuisses.' },
        { t: 'Monte', s: 'Plie les coudes vers la poitrine', d: 'Plie les coudes pour amener le kettlebell vers la poitrine, coudes collés au corps.' },
        { t: 'Descends', s: 'Lentement, en trois secondes', d: 'Redescends lentement, en trois secondes environ.' },
      ],
      mistakes: [
        { s: 'Balancer avec le dos', d: 'Le buste reste immobile : si tu dois balancer, la série est finie.' },
        { s: 'Coudes qui avancent', d: 'Les coudes restent collés aux côtes.' },
        { s: 'Casser les poignets', d: 'La prise par les cornes garde les poignets neutres.' },
      ],
      muscles: { main: ['Biceps'], also: ['Avant-bras', 'Brachial'] },
      details: { forYou: 'Poignet droit : la prise par les cornes évite de plier le poignet.' },
      video: 'kettlebell curl horn grip',
    },

    /* ---------- Turkish get-up ---------- */
    getup: {
      images: pair('kettlebell-turkish-get-ups'),
      cues: ['Regarde le poing', 'Bras verrouillé', 'Lent, sans élan'],
      steps: [
        { t: 'Roll to elbow', s: 'Roule sur le coude opposé', d: 'Pousse avec le pied au sol et roule sur le coude opposé. Le bras du haut reste vertical, le regard sur le poing.' },
        { t: 'Post to hand', s: 'Passe du coude à la main', d: 'Passe du coude à la main, bras d’appui tendu, poitrine ouverte.' },
        { t: 'High bridge', s: 'Monte les hanches', d: 'Pousse les hanches vers le haut. Tu es en appui sur la main et le pied, jambe tendue au sol.' },
        { t: 'Leg sweep', s: 'Glisse la jambe, genou au sol', d: 'Passe la jambe tendue sous toi et pose le genou au sol, derrière la main d’appui.' },
        { t: 'Windmill', s: 'Redresse le buste, fente basse', d: 'Redresse le buste en décollant la main du sol. Aligne le genou et le pied arrière : tu es en fente basse, genou posé.' },
        { t: 'Stand', s: 'Relève-toi, bras toujours verrouillé', d: 'Relève-toi de la fente, bras toujours verrouillé au-dessus de la tête.' },
        { t: 'Retour', s: 'Tout à l’envers, lentement', d: 'Refais chaque étape à l’envers, lentement, jusqu’à te retrouver allongé.' },
      ],
      mistakes: [
        { s: 'Bras qui part en avant', d: 'Le bras du haut ne bouge pas : il reste vertical et verrouillé, poignet droit.' },
        { s: 'Quitter le poing des yeux', d: 'Garde les yeux sur le poing jusqu’à la fente : tu sais toujours où est la charge.' },
        { s: 'Se relever d’un élan', d: 'Pas d’élan : chaque étape est une pose que tu pourrais tenir.' },
      ],
      muscles: { main: ['Épaules', 'Abdos', 'Fessiers'], also: ['Obliques', 'Triceps', 'Quadriceps'] },
      details: {
        intro: 'Départ allongé sur le dos, kettlebell (ou poing vide) bras tendu à la verticale. Jambe du même côté pliée, pied à plat ; l’autre bras et l’autre jambe écartés à 45°.',
        forYou: 'Commence à vide ou avec une chaussure posée sur le poing. Charge seulement après 100 get-ups à vide par côté.',
      },
      video: 'turkish get up step by step tutorial StrongFirst',
    },

    getup_load: { sameAs: 'getup' },

    /* ---------- Gainage et porté ---------- */
    deadbug: {
      images: pair('dead-bug'),
      cues: ['Bas du dos plaqué', 'Bouge lentement', 'Expire en allongeant'],
      steps: [
        { t: 'Place', s: 'Sur le dos, bras levés, genoux à 90°', d: 'Sur le dos, bras tendus vers le plafond, hanches et genoux pliés à 90°.' },
        { t: 'Allonge', s: 'Bras et jambe opposés, expire', d: 'Allonge lentement le bras et la jambe opposés vers le sol, en expirant.' },
        { t: 'Reviens', s: 'Au centre, puis change de côté', d: 'Reviens au centre et change de côté.' },
      ],
      mistakes: [
        { s: 'Dos qui se décolle', d: 'Le bas du dos reste plaqué au sol pendant tout le mouvement.' },
        { s: 'Aller trop vite', d: 'Lent et contrôlé : la difficulté vient du contrôle, pas de la vitesse.' },
        { s: 'Bloquer la respiration', d: 'Expire pendant que tu allonges, inspire en revenant.' },
      ],
      muscles: { main: ['Abdos profonds', 'Grand droit'], also: ['Fléchisseurs de hanche'] },
      details: { forYou: 'Dos : si le bas du dos décolle, allonge moins loin.' },
      video: 'dead bug exercise tutorial',
    },

    sideplank: {
      images: [`${R}side-plank-main.webp`],
      imageNote: 'Sur l’image, appui sur la main : toi, sur le coude.',
      cues: ['Coude sous l’épaule', 'Hanches hautes', 'Corps aligné'],
      steps: [
        { t: 'Place', s: 'Sur le côté, coude sous l’épaule', d: 'Allongé sur le côté, coude sous l’épaule, jambes tendues l’une sur l’autre.' },
        { t: 'Monte', s: 'Hanches hautes, corps en ligne', d: 'Monte les hanches pour aligner chevilles, hanches et épaules.' },
        { t: 'Tiens', s: 'Respire, puis change de côté', d: 'Tiens la durée prévue en respirant calmement, puis change de côté.' },
      ],
      mistakes: [
        { s: 'Hanches qui tombent', d: 'Les hanches restent hautes, alignées avec le corps.' },
        { s: 'Épaule qui s’affaisse', d: 'Pousse le sol avec l’avant-bras pour garder l’épaule stable.' },
        { s: 'Bloquer la respiration', d: 'Respire calmement pendant tout le maintien.' },
      ],
      muscles: { main: ['Obliques', 'Abdos profonds'], also: ['Moyen fessier', 'Épaules'] },
      details: { forYou: 'Sur le coude plutôt que sur la main : ça ménage le poignet droit. Version plus facile : genoux au sol.' },
      video: 'side plank on elbow tutorial McGill',
    },

    suitcase: {
      images: [`${R}suitcase-carry-main.webp`],
      cues: ['Épaules à niveau', 'Ne penche pas', 'Marche lentement'],
      steps: [
        { t: 'Prise', s: 'KB d’une main, comme une valise', d: 'Ramasse le kettlebell d’une main, comme une valise, en deadlift.' },
        { t: 'Gaine', s: 'Abdos serrés, épaules basses', d: 'Serre les abdos, épaules basses et à niveau.' },
        { t: 'Marche', s: 'Pas lents, buste bien droit', d: 'Marche à petits pas lents, sans pencher vers le kettlebell.' },
        { t: 'Change', s: 'Même durée de l’autre côté', d: 'Repose-le en deadlift et fais la même durée de l’autre côté.' },
      ],
      mistakes: [
        { s: 'Pencher vers le poids', d: 'Le buste reste vertical : c’est tout le travail de l’exercice.' },
        { s: 'Épaule qui remonte', d: 'L’épaule côté libre ne monte pas pour compenser.' },
        { s: 'Marcher trop vite', d: 'Lentement : plus tu vas vite, moins tu gaines.' },
      ],
      muscles: { main: ['Obliques', 'Avant-bras'], also: ['Lombaires', 'Moyen fessier', 'Trapèzes'] },
      details: { forYou: 'Poignet droit : poignet aligné avec l’avant-bras, ne laisse pas le kettlebell le plier.' },
      video: 'suitcase carry kettlebell tutorial',
    },
  };
})();
