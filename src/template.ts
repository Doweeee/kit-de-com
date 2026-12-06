// Format des templates (public/bibliotheque/templates/<id>.json) et leur
// validation. Utilisé par le site et par la construction (vite.config.ts).

import { STATUTS, type Manifeste, type Statut } from './bibliotheque'

// Historique du format :
// 1 : une seule page (`fond` et `elements` à la racine).
// 2 : plusieurs pages (`pages`), styles dans un texte, texte justifié.
export const VERSION_FORMAT_TEMPLATE = 2

// Toutes les positions et tailles sont dans l'unité du format : millimètres
// pour un support imprimé, pixels pour un visuel d'écran.
export type Format = { largeur: number; hauteur: number; unite: 'mm' | 'px' }

// `rotation` : en degrés, sens horaire, autour du coin supérieur gauche.
// `libre` : élément ajouté dans l'éditeur, que l'on peut déplacer,
// redimensionner, tourner et supprimer.
type Base = { id: string; x: number; y: number; largeur: number; rotation?: number; libre?: boolean }

// Partie d'un texte mise en valeur : caractères de `debut` (inclus) à `fin`
// (exclu), retours à la ligne compris.
export type Style = { debut: number; fin: number; couleur?: string; graisse?: number }

// Texte. S'il est `editable`, le visiteur peut changer le texte, la taille et
// la couleur (parmi celles du volet). Sinon il est verrouillé.
// `copieDe` : id d'un texte éditable dont celui-ci reprend chaque
// modification (par exemple le second exemplaire d'un bandeau à découper).
export type ElementTexte = Base & {
  type: 'texte'
  texte: string
  police: string
  graisse: number
  taille: number
  couleur: string
  alignement: 'gauche' | 'centre' | 'droite' | 'justifie'
  interligne?: number
  // Étirement horizontal des lettres (1 = normal), pour reproduire un
  // lettrage d'origine plus large ou plus serré que la police.
  etirement?: number
  // Espacement entre les lettres, en millièmes de la taille (négatif : serré).
  espacement?: number
  styles?: Style[]
  editable?: boolean
  copieDe?: string
}
// Rectangle plein (`couleur`), encadré (`contour`), ou les deux. `arrondi` :
// rayon des coins ; un carré d'arrondi égal à la moitié de son côté est un rond.
export type Contour = { couleur: string; epaisseur: number; tirets?: boolean }
export type ElementRectangle = Base & { type: 'rectangle'; hauteur: number; couleur?: string; contour?: Contour; arrondi?: number }
// Image : chemin dans la bibliothèque (logos/...) ou image intégrée (data:...).
// La hauteur suit la largeur pour garder les proportions. `editable` : le
// visiteur peut la remplacer par une image à lui, dans le même cadre.
export type ElementImage = Base & { type: 'image'; source: string; editable?: boolean }

export type Element = ElementTexte | ElementRectangle | ElementImage

export type Page = { fond: string; elements: Element[] }

export type Template = {
  versionFormat: number
  id: string
  titre: string
  volet: string
  statut: Statut
  etiquettes: string[]
  format: Format
  pages: Page[]
}

// Ce que la galerie connaît d'un template, sans ses éléments.
export type ResumeTemplate = Pick<Template, 'id' | 'titre' | 'volet' | 'statut' | 'etiquettes' | 'format'> & { nbPages: number }

// Fait passer un template d'une version ancienne à la version courante, une
// étape à la fois. Une version inconnue est refusée avec un message clair.
export function migrerTemplate(donnees: Record<string, unknown>): Template {
  let t = donnees
  if (t.versionFormat === 1) {
    const { fond, elements, ...reste } = t
    t = { ...reste, versionFormat: 2, pages: [{ fond, elements }] }
  }
  if (t.versionFormat === VERSION_FORMAT_TEMPLATE) return t as unknown as Template
  throw new Error(
    `Ce fichier est au format ${String(donnees.versionFormat)}, or le Kit de com ne lit que les formats 1 à ${VERSION_FORMAT_TEMPLATE}.`,
  )
}

// Renvoie la liste des erreurs du template (vide s'il est valide).
export function validerTemplate(t: Template, m: Manifeste, existe: (chemin: string) => boolean): string[] {
  const erreurs: string[] = []
  const hex = /^#[0-9a-f]{6}$/i
  const ici = `template "${t.id}"`

  if (!m.volets.some((v) => v.id === t.volet)) erreurs.push(`${ici} : volet "${t.volet}" inconnu`)
  if (!STATUTS.includes(t.statut)) erreurs.push(`${ici} : statut "${t.statut}" inconnu`)
  if (!Array.isArray(t.etiquettes)) erreurs.push(`${ici} : "etiquettes" doit être une liste`)
  if (!t.format || !['mm', 'px'].includes(t.format.unite) || !(t.format.largeur > 0) || !(t.format.hauteur > 0))
    erreurs.push(`${ici} : format invalide (largeur, hauteur positives et unite "mm" ou "px")`)
  if (!Array.isArray(t.pages) || !t.pages.length) return [...erreurs, `${ici} : il faut au moins une page`]

  // Couleurs et polices autorisées : celles du volet.
  const couleurs = new Set(m.couleurs.filter((c) => c.volets.includes(t.volet)).map((c) => c.hex.toLowerCase()))
  const polices = m.polices.filter((p) => p.volets.includes(t.volet))
  const tous = t.pages.flatMap((p) => p.elements ?? [])
  const ids = new Set<string>()
  const couleurValide = (c: unknown) => couleurs.has(String(c).toLowerCase())
  const graisseValide = (famille: string, graisse: number) =>
    polices.some((p) => p.famille === famille && p.fichiers.some((f) => f.poids === graisse && f.style === 'normal'))

  t.pages.forEach((page, n) => {
    const pg = `${ici}, page ${n + 1}`
    if (!hex.test(page.fond)) erreurs.push(`${pg} : fond "${page.fond}" n'est pas un code #rrggbb`)
    if (!Array.isArray(page.elements)) return erreurs.push(`${pg} : "elements" doit être une liste`)

    for (const e of page.elements) {
      const el = `${pg}, élément "${e.id}"`
      if (!e.id) erreurs.push(`${pg} : un élément n'a pas d'id`)
      if (ids.has(e.id)) erreurs.push(`${el} : id en double`)
      ids.add(e.id)
      if (![e.x, e.y, e.largeur].every((v) => typeof v === 'number')) erreurs.push(`${el} : x, y et largeur doivent être des nombres`)

      if (e.type === 'texte') {
        if (!polices.some((p) => p.famille === e.police)) erreurs.push(`${el} : police "${e.police}" hors de la charte du volet`)
        else if (!graisseValide(e.police, e.graisse)) erreurs.push(`${el} : graisse ${e.graisse} non disponible pour ${e.police}`)
        if (!couleurValide(e.couleur)) erreurs.push(`${el} : couleur "${e.couleur}" hors de la charte du volet`)
        if (!['gauche', 'centre', 'droite', 'justifie'].includes(e.alignement)) erreurs.push(`${el} : alignement "${e.alignement}" inconnu`)
        if (!(e.taille > 0)) erreurs.push(`${el} : taille invalide`)
        if (e.etirement !== undefined && !(e.etirement > 0)) erreurs.push(`${el} : étirement invalide`)
        if (e.espacement !== undefined && typeof e.espacement !== 'number') erreurs.push(`${el} : espacement invalide`)
        for (const s of e.styles ?? []) {
          if (!(s.debut >= 0 && s.fin > s.debut && s.fin <= e.texte.length)) erreurs.push(`${el} : style ${s.debut}-${s.fin} hors du texte`)
          if (s.couleur !== undefined && !couleurValide(s.couleur)) erreurs.push(`${el} : couleur de style "${s.couleur}" hors de la charte du volet`)
          if (s.graisse !== undefined && !graisseValide(e.police, s.graisse)) erreurs.push(`${el} : graisse de style ${s.graisse} non disponible pour ${e.police}`)
        }
        if (e.copieDe) {
          const source = tous.find((s) => s.id === e.copieDe)
          if (!source || source.type !== 'texte' || !source.editable) erreurs.push(`${el} : copieDe "${e.copieDe}" doit désigner un texte éditable`)
          if (e.editable) erreurs.push(`${el} : une copie ne peut pas être elle-même éditable`)
        }
      } else if (e.type === 'rectangle') {
        if (e.couleur === undefined && !e.contour) erreurs.push(`${el} : il faut une couleur, un contour ou les deux`)
        if (e.couleur !== undefined && !couleurValide(e.couleur)) erreurs.push(`${el} : couleur "${e.couleur}" hors de la charte du volet`)
        if (e.contour && !couleurValide(e.contour.couleur)) erreurs.push(`${el} : couleur de contour "${e.contour.couleur}" hors de la charte du volet`)
        if (e.contour && !(e.contour.epaisseur > 0)) erreurs.push(`${el} : épaisseur de contour invalide`)
        if (!(e.hauteur > 0)) erreurs.push(`${el} : hauteur invalide`)
      } else if (e.type === 'image') {
        if (!e.source.startsWith('data:image/') && !existe(e.source)) erreurs.push(`${el} : image ${e.source} introuvable`)
      } else {
        erreurs.push(`${el} : type "${(e as { type: string }).type}" inconnu`)
      }
    }
  })
  return erreurs
}
