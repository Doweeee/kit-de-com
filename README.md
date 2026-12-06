# Kit de com

Éditeur de visuels aux couleurs de Pause IA : ouvrir un modèle, le modifier, le télécharger en PNG, JPEG ou PDF. Tout se passe dans le navigateur, rien n'est envoyé à un serveur.

Site : https://doweeee.github.io/kit-de-com/

Le cahier des charges est dans [docs/cahier-des-charges.md](docs/cahier-des-charges.md).

## État

Phase 1 en cours. Sont en place : le squelette du site, le déploiement automatique et une page de test technique (`#/test-export`) qui vérifie les polices de la charte et les exports.

## Développer

Prérequis : Node.js 22 ou plus récent.

```
npm install
npm run dev
```

Le site s'ouvre sur http://localhost:5173/kit-de-com/. `npm run build` vérifie les types et produit le site dans `dist/`.

Chaque envoi sur la branche `main` reconstruit et publie le site (GitHub Actions).

## Bibliothèque

Les éléments de la charte sont dans `public/bibliotheque/` :

- `logos/` : logos officiels Pause IA (SVG).
- `polices/` : Saira Condensed et Libre Franklin, sous licence SIL Open Font License (fichiers `OFL-*.txt`), reprises des dépôts de pauseia.fr et de la Fresque.

## Choix techniques

TypeScript, Vite, React, Fabric.js (canevas), pdf-lib (PDF). Le PDF contient une image rendue à 300 ppp, découpée en bandes pour rester sous la limite de taille des canevas de Safari.

## Licence

Code sous licence GNU AGPL-3.0 ou ultérieure (voir [LICENSE](LICENSE)). Les logos restent la propriété de Pause IA. Les polices gardent leur propre licence (OFL).
