import type { Manifeste } from './bibliotheque'
import { migrerTemplate, validerTemplate, type Template } from './template'

// Un projet enregistré est un fichier JSON au format des templates : le
// visuel avec toutes ses modifications. Il ne quitte jamais l'ordinateur.

// Projet ouvert depuis un fichier, en attente d'affichage sur #/projet.
// Le numéro change à chaque ouverture, pour recréer l'éditeur.
let projetOuvert: { document: Template; numero: number } | null = null
export const lireProjetOuvert = () => projetOuvert

export async function ouvrirProjet(fichier: File, manifeste: Manifeste): Promise<void> {
  let donnees: Record<string, unknown>
  try {
    donnees = JSON.parse(await fichier.text())
  } catch {
    throw new Error("Ce fichier n'est pas un projet Kit de com (JSON illisible).")
  }
  const projet = migrerTemplate(donnees)
  // Les images de la bibliothèque sont supposées présentes : seule la charte
  // est vérifiée ici.
  const erreurs = validerTemplate(projet, manifeste, () => true)
  if (erreurs.length) throw new Error(`Ce projet ne respecte pas la charte :\n- ${erreurs.join('\n- ')}`)
  ouvrirDocument(projet)
}

// Ouvre un document (projet relu ou page vierge) dans l'éditeur, sur #/projet.
export function ouvrirDocument(document: Template) {
  projetOuvert = { document, numero: (projetOuvert?.numero ?? 0) + 1 }
  // Déjà sur #/projet : on signale quand même le changement pour réafficher.
  if (window.location.hash === '#/projet') window.dispatchEvent(new HashChangeEvent('hashchange'))
  else window.location.hash = '#/projet'
}

export function telechargerJson(donnees: unknown, nomFichier: string) {
  const blob = new Blob([JSON.stringify(donnees, null, 2) + '\n'], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomFichier
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Identifiant de fichier tiré d'un titre : minuscules, sans accents, tirets.
export function identifiant(titre: string): string {
  return titre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
}

// Lit une image choisie par le visiteur et la réduit si elle dépasse 2500 px,
// pour garder des fichiers de projet raisonnables. Renvoie une URL data:.
export async function lireImage(fichier: File): Promise<string> {
  const url = await new Promise<string>((ok, ko) => {
    const lecteur = new FileReader()
    lecteur.onload = () => ok(String(lecteur.result))
    lecteur.onerror = () => ko(new Error("Impossible de lire l'image."))
    lecteur.readAsDataURL(fichier)
  })
  const image = new Image()
  image.src = url
  await image.decode()
  const MAX = 2500
  const echelle = Math.min(1, MAX / Math.max(image.naturalWidth, image.naturalHeight))
  if (echelle === 1 || fichier.type === 'image/svg+xml') return url
  const canevas = document.createElement('canvas')
  canevas.width = Math.round(image.naturalWidth * echelle)
  canevas.height = Math.round(image.naturalHeight * echelle)
  canevas.getContext('2d')!.drawImage(image, 0, 0, canevas.width, canevas.height)
  return fichier.type === 'image/png' ? canevas.toDataURL('image/png') : canevas.toDataURL('image/jpeg', 0.9)
}
