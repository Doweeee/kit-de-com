// Format des templates (public/bibliotheque/templates/<id>.json) et leur
// validation. Utilisé par le site et par la construction (vite.config.ts).

import { STATUTS, type Manifeste, type Statut } from './bibliotheque'

export const VERSION_FORMAT_TEMPLATE = 1

// Toutes les positions et tailles sont dans l'unité du format : millimètres
// pour un support imprimé, pixels pour un visuel d'écran.
export type Format = { largeur: number; hauteur: number; unite: 'mm' | 'px' }

// `rotation` : en degrés, sens horaire, autour du coin supérieur gauche.
type Base = { id: string; x: number; y: number; largeur: number; rotation?: number }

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
  alignement: 'gauche' | 'centre' | 'droite'
  interligne?: number
  editable?: boolean
  copieDe?: string
}
// Rectangle plein (`couleur`), encadré (`contour`), ou les deux. `arrondi` :
// rayon des coins ; un carré d'arrondi égal à la moitié de son côté est un rond.
export type Contour = { couleur: string; epaisseur: number; tirets?: boolean }
export type ElementRectangle = Base & { type: 'rectangle'; hauteur: number; couleur?: string; contour?: Contour; arrondi?: number }
// Image : chemin dans la bibliothèque (logos/...) ou image intégrée (data:...).
// La hauteur suit la largeur pour garder les proportions.
export type ElementImage = Base & { type: 'image'; source: string }

export type Element = ElementTexte | ElementRectangle | ElementImage

export type Template = {
  versionFormat: number
  id: string
  titre: string
  volet: string
  statut: Statut
  etiquettes: string[]
  format: Format
  fond: string
  elements: Element[]
}

// Ce que la galerie connaît d'un template, sans ses éléments.
export type ResumeTemplate = Pick<Template, 'id' | 'titre' | 'volet' | 'statut' | 'etiquettes' | 'format'>

// Fait passer un template d'une version ancienne à la version courante.
// Seule la version 1 existe : une autre version est refusée clairement.
export function migrerTemplate(donnees: { versionFormat?: unknown }): Template {
  if (donnees.versionFormat === VERSION_FORMAT_TEMPLATE) return donnees as Template
  throw new Error(
    `Ce fichier est au format ${String(donnees.versionFormat)}, or le Kit de com ne lit que le format ${VERSION_FORMAT_TEMPLATE}.`,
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
  if (!hex.test(t.fond)) erreurs.push(`${ici} : fond "${t.fond}" n'est pas un code #rrggbb`)
  if (!Array.isArray(t.elements)) return [...erreurs, `${ici} : "elements" doit être une liste`]

  // Couleurs et polices autorisées : celles du volet.
  const couleurs = new Set(m.couleurs.filter((c) => c.volets.includes(t.volet)).map((c) => c.hex.toLowerCase()))
  const polices = m.polices.filter((p) => p.volets.includes(t.volet))
  const ids = new Set<string>()

  for (const e of t.elements) {
    const el = `${ici}, élément "${e.id}"`
    if (!e.id) erreurs.push(`${ici} : un élément n'a pas d'id`)
    if (ids.has(e.id)) erreurs.push(`${el} : id en double`)
    ids.add(e.id)
    if (![e.x, e.y, e.largeur].every((n) => typeof n === 'number')) erreurs.push(`${el} : x, y et largeur doivent être des nombres`)

    if (e.type === 'texte') {
      const police = polices.find((p) => p.famille === e.police)
      if (!police) erreurs.push(`${el} : police "${e.police}" hors de la charte du volet`)
      else if (!police.fichiers.some((f) => f.poids === e.graisse && f.style === 'normal'))
        erreurs.push(`${el} : graisse ${e.graisse} non disponible pour ${e.police}`)
      if (!couleurs.has(String(e.couleur).toLowerCase())) erreurs.push(`${el} : couleur "${e.couleur}" hors de la charte du volet`)
      if (!['gauche', 'centre', 'droite'].includes(e.alignement)) erreurs.push(`${el} : alignement "${e.alignement}" inconnu`)
      if (!(e.taille > 0)) erreurs.push(`${el} : taille invalide`)
      if (e.copieDe) {
        const source = t.elements.find((s) => s.id === e.copieDe)
        if (!source || source.type !== 'texte' || !source.editable) erreurs.push(`${el} : copieDe "${e.copieDe}" doit désigner un texte éditable`)
        if (e.editable) erreurs.push(`${el} : une copie ne peut pas être elle-même éditable`)
      }
    } else if (e.type === 'rectangle') {
      if (e.couleur === undefined && !e.contour) erreurs.push(`${el} : il faut une couleur, un contour ou les deux`)
      if (e.couleur !== undefined && !couleurs.has(e.couleur.toLowerCase())) erreurs.push(`${el} : couleur "${e.couleur}" hors de la charte du volet`)
      if (e.contour && !couleurs.has(String(e.contour.couleur).toLowerCase())) erreurs.push(`${el} : couleur de contour "${e.contour.couleur}" hors de la charte du volet`)
      if (e.contour && !(e.contour.epaisseur > 0)) erreurs.push(`${el} : épaisseur de contour invalide`)
      if (!(e.hauteur > 0)) erreurs.push(`${el} : hauteur invalide`)
    } else if (e.type === 'image') {
      if (!e.source.startsWith('data:image/') && !existe(e.source)) erreurs.push(`${el} : image ${e.source} introuvable`)
    } else {
      erreurs.push(`${el} : type "${(e as { type: string }).type}" inconnu`)
    }
  }
  return erreurs
}
