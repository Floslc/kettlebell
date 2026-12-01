# Kettlebell

PWA perso pour suivre un programme kettlebell. HTML/CSS/JS vanilla, aucune dépendance.

## Lancer en local

    cd "APPLI SPORT"
    python3 -m http.server 8765

Puis ouvrir http://localhost:8765 (le service worker fonctionne sur localhost).

## Installer sur iPhone (GitHub Pages)

1. Créer un dépôt sur GitHub (ex. `kettlebell`) et y envoyer ces fichiers.
2. Settings > Pages > Source : `Deploy from a branch`, branche `main`, dossier `/ (root)`.
3. Ouvrir `https://<ton-pseudo>.github.io/kettlebell/` dans **Safari** sur l'iPhone.
4. Bouton Partager > **Sur l'écran d'accueil**.

## Modifier le programme

Tout est dans `program.js` (exercices, niveaux, séances, règles, tests).
Après une modification déployée, incrémente `CACHE` dans `sw.js` (`kb-v2`...) puis ouvre l'app deux fois.

## Crédits

Exercise data by [RepDB](https://repdb.co) (repdb.co).
Les images de `img/exercises/repdb/` sont © RepDB, sous licence RepDB Free Tier : usage dans cette application uniquement, non redistribuables (voir `img/exercises/repdb/NOTICE.md`).
Les schémas de `img/exercises/diagrams/` sont des dessins géométriques originaux.
