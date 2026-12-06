# Cahier des charges : Kit de com (éditeur de visuels)

Nom de l'outil : Kit de com. Document de cadrage pour démarrer le développement avec Claude Code.

**En bref** : Kit de com est un site où chacun ouvre un template de la charte, l'édite et l'exporte en PNG ou en PDF. Ce cahier détaille la phase 1, sans serveur. Les phases 2 et 3 sont décrites brièvement, pour ne pas fermer la porte.

## 1. Contexte

Pause IA est une association française de sensibilisation aux risques de l'IA. Elle a deux entités publiques distinctes mais une seule association : pauseia.fr (campagnes, manifestations, événements) et fresquedelia.org (la Fresque des risques de l'IA, animée par des Groupes Locaux et en ateliers physiques).

Besoin : produire des supports visuels (affiches, flyers, visuels pour les réseaux sociaux, bannières) cohérents avec la charte graphique, réutilisables par des personnes qui ne sont pas graphistes. Le goulot actuel est le nombre de personnes qui ont les outils et les compétences graphiques. Il n'existe pas de vitrine commune où voir, récupérer, éditer et stocker les éléments de charte (couleurs, polices, logos, symboles, fonds, gabarits).

Inspiration principale : Aktivisda (https://framagit.org/aktivisda/aktivisda, licence AGPLv3), utilisé notamment par l'instance de Climate Fresk. Ce qu'on en retient : la charte comme données, des templates avec champs éditables, une bibliothèque (symboles, fonds, couleurs, polices, QR code), la traduction. Ce qu'on veut en plus : partir de zéro avec les assets disponibles, une administration plus riche, et une bibliothèque qui s'enrichit par l'usage. On s'inspire du modèle, on ne copie pas le code (cela évite les obligations de l'AGPL).

## 2. Objectifs et non-objectifs

Objectifs :

- Offrir une vitrine de la charte : couleurs (avec codes copiables), polices, logos et symboles, fonds, QR code, gabarits.
- Permettre à n'importe qui, sans compte ni code, d'ouvrir un template, de le modifier, de l'exporter en image ou en PDF imprimable, ou de partir de zéro avec les assets de la charte.
- Permettre à des admins d'ajouter, modifier et organiser templates et assets directement depuis le site, sans passer par une PR GitHub (à partir de la phase 2).
- Construire l'outil en l'utilisant : démarrer petit, enrichir par l'usage.
- À terme, un volet participatif : des utilisateurs proposent leurs créations, validées par un admin avant d'entrer dans la bibliothèque officielle.

Non-objectifs :

- Ne pas viser un Canva complet. Le périmètre est limité aux besoins de la phase en cours.
- Pas de comptes individuels, pas de gestion d'équipe.
- Pas de champ auteur ni de mention de filiation ("dérivé de tel template") sur les créations.

## 3. Utilisateurs et rôles

Une seule base de code, des droits différents (pas deux versions de l'application) :

- **Visiteur** : consulte tout, édite, exporte. Ne sauvegarde rien dans la bibliothèque partagée.
- **Contributeur** (phase 3) : en plus, propose une création à la communauté, via un code de contributeur.
- **Admin** : ajoute, modifie, supprime, valide les propositions, via un code d'accès partagé (pas de comptes individuels).

En phase 1, il n'y a pas de rôle dans l'interface : l'admin est la personne qui ajoute les fichiers au dépôt.

## 4. Principes de conception

- Commencer par le mode **template contraint** : des zones éditables (texte, image), le reste verrouillé. Le canevas entièrement libre (partir de zéro) vient après, mais l'architecture doit le permettre.
- Le format des templates est **versionné dès le premier fichier** (numéro de version dans chaque fichier), avec un chemin de migration.
- Chaque template et chaque asset porte dès le départ un **statut** (privé, proposé, officiel) et des **étiquettes** (type de support, volet Pause IA ou Fresque, événement, etc.), même si seul "officiel" est utilisé au début.
- Avant d'ouvrir l'ajout direct (phase 2), prévoir **corbeille, historique et sauvegarde** : sans PR, il n'y a plus de relecture ni de retour arrière gratuit.
- Des **URL stables** pour chaque page et chaque template, pour que les liens puissent être donnés aux Groupes Locaux.
- Interface en français, structure prête pour la traduction (clés de texte, pas de texte en dur dispersé).

## 5. Fonctionnalités par phase

### Phase 0 : décisions techniques (avant de coder)

Claude Code propose et fait valider avant d'écrire du code : langage et framework front, bibliothèque d'édition canvas (pistes : Konva, Fabric.js, tldraw dont la licence est à vérifier pour cet usage), gestion des polices, méthode d'export PDF, structure du dépôt, hébergement initial sur GitHub Pages.

### Phase 1 : MVP sans serveur

- Bibliothèque lue depuis le dépôt : dossiers d'assets plus un fichier de description (manifeste JSON) pour couleurs, polices, logos et symboles, fonds, gabarits.
- Pages : galerie des templates, symboles, fonds, couleurs (codes copiables), polices, générateur de QR code avec logo, à propos. Filtres par volet et par étiquette.
- Éditeur : ouvrir un template, modifier les zones éditables ; ajouter texte, image importée, symbole, forme ; couleurs et polices limitées à la charte ; annuler et rétablir ; zoom.
- Export PNG et PDF. Le PDF doit être imprimable (haute résolution, fonds perdus en option).
- Sauvegarde et réouverture d'un projet en fichier local (JSON). Rien n'est envoyé à un serveur.
- Création d'un template depuis l'éditeur : bouton "enregistrer comme template" avec marquage des zones éditables, qui produit un fichier que l'admin ajoute au dépôt à la main.
- Import manuel des éléments existants de la charte (couleurs, polices, logos, affiches de Pause IA).

### Plus tard : phases 2 et 3 (ne pas implémenter maintenant)

Seule exigence pour l'instant : ne pas fermer la porte à ces phases.

- Phase 2 : stockage partagé, accès admin par code d'accès vérifié côté serveur, ajout et modification d'assets et de templates depuis l'interface, corbeille et historique.
- Phase 3 : rôles visiteur, contributeur et admin, propositions de créations validées par un admin, cases de droits sur les images, règle sur les photos de personnes, groupe pilote de Groupes Locaux, mode canevas libre (partir de zéro) s'il n'est pas déjà livré.

## 6. Modèle de données (esquisse)

À affiner en phase 0.

- **Asset** (logo, symbole, fond, image, couleur, police) et **Template** (format, calques, zones éditables, version du format).
- Chaque template et chaque asset porte un statut (privé, proposé, officiel) et des étiquettes (support, volet, événement).
- Pas d'auteur, pas de filiation.

## 7. Exigences non fonctionnelles

- Usage principal sur ordinateur, vitrine consultable sur mobile (hypothèse à confirmer).
- Accessibilité de base : contrastes, clavier, textes alternatifs.
- Aucune donnée personnelle collectée en phase 1. Aucun secret dans le code client.
- Code open source, licence à choisir. Hébergement GitHub Pages, compte personnel pour les essais puis organisation Pause IA.

## 8. Charte graphique

Les éléments existants (couleurs, polices, logos, gabarits, affiches) sont fournis par le demandeur et importés à la main. Claude Code n'invente pas la charte : il utilise des éléments factices clairement identifiés tant que les vrais ne sont pas fournis.

## 9. Règles de travail pour Claude Code

- Avant d'implémenter, énoncer les hypothèses et les interprétations possibles. En cas de doute, poser des questions de clarification plutôt que choisir en silence.
- Écrire le code le plus simple possible : pas d'abstraction spéculative, pas de flexibilité non demandée, pas de gestion d'erreur pour des cas impossibles.
- Pour toute modification de code existant : changements minimaux et ciblés, sans refactoring ni nettoyage hors sujet, en respectant le style existant.
- Aucun tiret cadratin ni demi-cadratin, ni dans les réponses, ni dans le code, les commentaires, les chaînes, les messages d'erreur, la documentation ou les messages de commit.
- Pour chaque tâche : un plan de vérification court (objectif -> contrôle), puis un compte-rendu de ce qui a réellement été vérifié, pas une simple affirmation que c'est fait.
- Interface et documentation en français.

## 10. Critère d'acceptation de la phase 1

Produire de bout en bout, depuis le site : (a) une affiche de manifestation à partir d'un template, exportée en PDF imprimable ; (b) un visuel d'événement pour les réseaux sociaux, exporté en PNG ; (c) un nouveau template créé dans l'éditeur, ajouté au dépôt et visible dans la galerie.

Plan de vérification de la phase 1 (objectif -> contrôle) :

- Bibliothèque lisible -> les pages couleurs, polices, symboles, fonds s'affichent depuis le manifeste, les codes de couleur se copient.
- Édition contrainte -> seules les zones marquées éditables sont modifiables ; polices et couleurs hors charte inaccessibles.
- Export fidèle -> le PDF et le PNG correspondent à ce qui est à l'écran (polices, positions), ouverture du PDF dans un lecteur standard et impression d'essai.
- Persistance locale -> un projet sauvegardé se rouvre à l'identique.
- Format versionné -> chaque fichier de template contient sa version, un fichier d'une version plus ancienne se charge ou échoue avec un message clair.
- URL stables -> un lien vers un template ouvre ce template dans un navigateur neuf.

## 11. Points ouverts

- Formats de templates à fournir en premier (A4, A3, post carré, story, bannière).
- Besoin d'usage sur mobile pour l'éditeur.
- Gouvernance : qui valide les propositions (phase 3).
- Domaine du site et service de stockage (phase 2).
- Risques à surveiller : export imprimable et polices à tester tôt, dérive du périmètre (s'en tenir au critère d'acceptation de la phase en cours).

