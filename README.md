# Kit de com

Éditeur de visuels aux couleurs de Pause IA : ouvrir un modèle, le modifier, le télécharger en PNG, JPEG ou PDF. Tout se passe dans le navigateur, rien n'est envoyé à un serveur.

Site : https://doweeee.github.io/kit-de-com/

Le cahier des charges est dans [docs/cahier-des-charges.md](docs/cahier-des-charges.md).

## État

Phase 1 en cours. En place : le squelette du site, le déploiement automatique, une page par volet (Pause IA, Fresque des risques de l'IA) avec ses modèles, ses couleurs, ses polices et ses logos, et l'éditeur (`#/modele/<id>`) : textes du modèle modifiables (texte, taille, couleur de la charte), ajout de textes, images, logos et formes, annuler et rétablir, zoom, export PNG, JPEG et PDF, enregistrement et réouverture d'un projet (fichier JSON local), création d'un modèle.

## Développer

Prérequis : Node.js 22 ou plus récent.

```
npm install
npm run dev
```

Le site s'ouvre sur http://localhost:5173/kit-de-com/. `npm run build` vérifie les types et produit le site dans `dist/`.

Chaque envoi sur la branche `main` reconstruit et publie le site (GitHub Actions).

## Bibliothèque

Les éléments de la charte sont dans `public/bibliotheque/`, décrits par `manifeste.json` :

- `polices/` : fichiers WOFF2 et licences (toutes sous SIL Open Font License).
- `logos/` : logos officiels Pause IA (SVG, PNG, PDF et source Illustrator).

Les couleurs s'affichent par `groupe` (titre de section). Un logo a une image d'`apercu` et une liste de `telechargements`.

Pour ajouter une couleur, une police ou un logo : déposer le fichier dans le bon dossier, puis ajouter une entrée dans `manifeste.json` en copiant une entrée existante. Chaque entrée porte un `id` unique, un ou plusieurs `volets` (`pause-ia`, `fresque`), un `statut` (`prive`, `propose` ou `officiel`) et des `etiquettes`.

La construction vérifie le manifeste : format, ids en double, codes couleur, volets connus, fichiers présents. En cas d'erreur, le site n'est pas publié et le journal de GitHub Actions liste les problèmes.

Les exports Canva des visuels existants sont dans `docs/references-canva/`.

## Modèles (templates)

Un modèle est un fichier `public/bibliotheque/templates/<id>.json`, dont le nom est son `id`. Il suffit de le déposer là : la galerie le découvre à la construction. Son adresse est `#/modele/<id>`.

Contenu, voir `src/template.ts` :

- `versionFormat` (2), `titre`, `volet`, `statut`, `etiquettes` ;
- `format` : `largeur`, `hauteur` et `unite` (`mm` pour un support imprimé, `px` pour un visuel d'écran). Toutes les positions et tailles du modèle sont dans cette unité ;
- `pages` : une ou plusieurs pages (recto, verso...), chacune avec son `fond` et ses `elements`, dessinés dans l'ordre : `texte`, `rectangle` ou `image` (`source` : chemin dans la bibliothèque, ou image intégrée en `data:`). Un texte avec `"editable": true` se modifie dans l'éditeur ; tout le reste est verrouillé.
- Options d'un texte : `alignement` (`gauche`, `centre`, `droite`, `justifie`), `interligne` (comme en CSS : hauteur de ligne divisée par la taille), `styles` (passages en couleur ou en gras, repérés par position de caractère), `etirement` (lettres élargies ou resserrées), `espacement` (entre les lettres, en millièmes de la taille), `copieDe` (id d'un texte éditable dont il reprend chaque modification, pour plusieurs exemplaires sur une même page).
- Autres options : `rotation` (degrés) sur tout élément ; pour un rectangle, `contour` (`couleur`, `epaisseur`, `tirets`) et `arrondi` ; pour une image, `editable` (le visiteur peut la remplacer) ; `libre` (élément ajouté dans l'éditeur, déplaçable et supprimable : n'apparaît que dans les projets).

### Créer un modèle depuis le site (admins)

1. Ouvrir un modèle existant, le modifier et y ajouter des éléments.
2. En bas du panneau de droite, ouvrir « Créer un modèle à partir de ce visuel », donner un titre et cocher les textes que les visiteurs pourront modifier.
3. « Télécharger le modèle » produit `<id>.json`.
4. Sur GitHub, ouvrir le dossier `public/bibliotheque/templates`, « Add file » puis « Upload files », déposer le fichier et valider (« Commit changes »).
5. Le site se reconstruit tout seul ; le modèle apparaît dans la galerie quelques minutes plus tard. Si un problème est détecté (couleur hors charte...), la construction échoue et l'onglet « Actions » du dépôt l'explique.

Un fichier au format 1 (une seule page, `fond` et `elements` à la racine) est converti automatiquement à la lecture.

Les images propres aux modèles (QR code, illustrations) sont dans `public/bibliotheque/images/`. Le QR code `qr-pauseia-campagnes.svg` mène à https://pauseia.fr/fr/campagnes.

La construction refuse un modèle dont une couleur ou une police n'appartient pas à la charte de son volet, dont une image manque, ou dont la version de format est inconnue.

## Choix techniques

TypeScript, Vite, React, Fabric.js (canevas), pdf-lib (PDF). Le PDF contient une image rendue à 300 ppp, découpée en bandes pour rester sous la limite de taille des canevas de Safari.

## Licence

Code sous licence GNU AGPL-3.0 ou ultérieure (voir [LICENSE](LICENSE)). Les logos restent la propriété de Pause IA. Les polices gardent leur propre licence (OFL).
