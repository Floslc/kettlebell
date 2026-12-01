# Kettlebell

PWA perso pour suivre un programme kettlebell (16 kg, 8 semaines), installable sur iPhone et utilisable hors ligne.

Stack : Vite + React + TypeScript + Tailwind CSS v4 + Motion, composants Fluid Functionalism et Magic UI, PWA via vite-plugin-pwa.

## Développer

    npm install
    npm run dev        # http://localhost:5173/kettlebell/
    npm test           # tests du moteur (migration des données, parité avec la version précédente)
    npm run build      # build de production dans dist/
    npm run preview    # sert dist/ sur le réseau local : http://<IP-du-Mac>:4173/kettlebell/

## Données

- Tout reste sur le téléphone (localStorage, clé `kettlebell.v1`, format v2). Export / import JSON dans Réglages.
- `src/data/program.js` (programme, niveaux, règles) et `src/data/exercises.js` (fiches) sont des données pures : modifie-les pour changer le programme.
- Le moteur (`src/engine/engine.ts`) est le portage fidèle de la version vanilla ; `src/engine/engine.test.ts` vérifie la migration et la parité.

## Déploiement

`.github/workflows/deploy.yml` construit l'app et la publie sur GitHub Pages (https://floslc.github.io/kettlebell/) à chaque push sur `main`, une fois la source de Pages réglée sur « GitHub Actions ».

## Crédits

Exercise data by [RepDB](https://repdb.co) (repdb.co).
Les images de `public/img/exercises/repdb/` sont © RepDB, sous licence RepDB Free Tier : usage dans cette application uniquement, non redistribuables (voir `public/img/exercises/repdb/NOTICE.md`).
Les schémas de `public/img/exercises/diagrams/` sont des dessins géométriques originaux.

## Licences des composants et bibliothèques

Chaque fichier copié garde en tête sa source et sa licence.

| Élément | Utilisé pour | Licence | Source |
|---|---|---|---|
| Fluid Functionalism (© 2026 Micka Touillaud) | Tabs (barre du bas, choix de séance), Checkbox, Switch, Slider, Accordion, Dialog, et leurs utilitaires (`src/lib`, `src/hooks`) | MIT | https://github.com/mickadesign/fluid-functionalism |
| Magic UI (© Magic UI) | Number Ticker, Blur Fade, Animated Circular Progress Bar, Shine Border | MIT | https://github.com/magicuidesign/magicui |
| shadcn/ui | Configuration et CLI d'installation (`components.json`, `cn`) | MIT | https://github.com/shadcn-ui/ui |
| Radix UI | Primitives accessibles (dialog, tabs, checkbox, switch, slider, accordion) | MIT | https://github.com/radix-ui/primitives |
| Motion | Animations, ressorts, gestes, transitions partagées | MIT | https://github.com/motiondivision/motion |
| canvas-confetti | Confettis de l'écran de fin | ISC | https://github.com/catdad/canvas-confetti |
| Lucide | Icônes | ISC | https://github.com/lucide-icons/lucide |
| class-variance-authority | Variantes de styles (bouton Fluid Functionalism) | Apache-2.0 | https://github.com/joe-bell/cva |
| clsx, tailwind-merge | Classes CSS | MIT | — |
| React, Tailwind CSS, Vite, vite-plugin-pwa, Workbox | Base de l'app, build et hors ligne | MIT | — |
| Archivo (police) | Typographie | SIL OFL 1.1 | https://fonts.google.com/specimen/Archivo |

Composants maison (bouton à ressort, compteur à chiffres qui défilent, liste d'échauffement, bouton « maintenir pour confirmer », toasts) : écrits pour l'app avec Motion.
Non utilisés : Aceternity UI (licence propriétaire incompatible avec un dépôt public) et RareUI (MIT + Commons Clause).
