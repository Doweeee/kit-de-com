// Format du manifeste de la bibliothèque (public/bibliotheque/manifeste.json)
// et sa validation. Ce fichier est utilisé par le site et par la construction
// (vite.config.ts) : un manifeste invalide fait échouer la construction.

export const VERSION_FORMAT = 1

export const STATUTS = ['prive', 'propose', 'officiel'] as const
export type Statut = (typeof STATUTS)[number]

type Commun = { id: string; volets: string[]; statut: Statut; etiquettes: string[] }

export type Volet = { id: string; nom: string; description: string; couleur: string }
// `groupe` : titre de la section où la couleur est affichée.
export type Couleur = Commun & { nom: string; hex: string; usage: string; groupe: string }
export type FichierPolice = { poids: number; style: 'normal' | 'italic'; fichier: string }
// `groupe` : titre de la section où la police est affichée.
export type Police = Commun & { famille: string; usage: string; groupe: string; licence: string; fichiers: FichierPolice[] }
// `apercu` : image affichée (SVG ou PNG). `telechargements` : fichiers proposés.
export type Logo = Commun & { nom: string; apercu: string; telechargements: string[]; fond: string; note?: string }

// Image utilisable dans les visuels (QR code, illustration...).
export type Ressource = Commun & { nom: string; fichier: string }

export type Manifeste = {
  versionFormat: number
  volets: Volet[]
  couleurs: Couleur[]
  polices: Police[]
  logos: Logo[]
  images: Ressource[]
}

// Chemins des fichiers, relatifs au dossier de la bibliothèque.
export const cheminPolice = (fichier: string) => `polices/${fichier}`
export const cheminLogo = (fichier: string) => `logos/${fichier}`
export const cheminImage = (fichier: string) => `images/${fichier}`

// Fait passer un manifeste d'une version ancienne à la version courante.
// Il n'existe pour l'instant que la version 1 : une autre version est refusée
// avec un message clair. Une future version 2 ajoutera ici l'étape 1 -> 2.
export function migrer(donnees: { versionFormat?: unknown }): Manifeste {
  if (donnees.versionFormat === VERSION_FORMAT) return donnees as Manifeste
  throw new Error(
    `Manifeste au format ${String(donnees.versionFormat)}, or ce site ne lit que le format ${VERSION_FORMAT}.`,
  )
}

// Renvoie la liste des erreurs du manifeste (vide s'il est valide).
// `existe` dit si un fichier de la bibliothèque est présent.
export function valider(m: Manifeste, existe: (chemin: string) => boolean): string[] {
  const erreurs: string[] = []
  const voletsConnus = new Set((m.volets ?? []).map((v) => v.id))

  function verifierCommun(section: string, el: Commun) {
    const ici = `${section} "${el.id}"`
    if (!el.id) erreurs.push(`${section} : un élément n'a pas d'id`)
    if (!STATUTS.includes(el.statut)) erreurs.push(`${ici} : statut "${el.statut}" inconnu (${STATUTS.join(', ')})`)
    if (!Array.isArray(el.etiquettes)) erreurs.push(`${ici} : "etiquettes" doit être une liste`)
    if (!Array.isArray(el.volets) || el.volets.length === 0) erreurs.push(`${ici} : au moins un volet attendu`)
    else for (const v of el.volets) if (!voletsConnus.has(v)) erreurs.push(`${ici} : volet "${v}" inconnu`)
  }

  function verifierIdsUniques(section: string, liste: { id: string }[]) {
    const vus = new Set<string>()
    for (const { id } of liste) {
      if (vus.has(id)) erreurs.push(`${section} : id "${id}" en double`)
      vus.add(id)
    }
  }

  const hex = /^#[0-9a-f]{6}$/i
  for (const section of ['volets', 'couleurs', 'polices', 'logos', 'images'] as const) {
    if (!Array.isArray(m[section])) {
      erreurs.push(`la section "${section}" manque ou n'est pas une liste`)
      return erreurs
    }
    verifierIdsUniques(section, m[section])
  }

  for (const v of m.volets) {
    if (!hex.test(v.couleur)) erreurs.push(`volet "${v.id}" : couleur "${v.couleur}" n'est pas un code #rrggbb`)
  }
  for (const c of m.couleurs) {
    verifierCommun('couleur', c)
    if (!hex.test(c.hex)) erreurs.push(`couleur "${c.id}" : "${c.hex}" n'est pas un code #rrggbb`)
    if (!c.groupe) erreurs.push(`couleur "${c.id}" : "groupe" manquant`)
  }
  for (const p of m.polices) {
    verifierCommun('police', p)
    if (!p.groupe) erreurs.push(`police "${p.id}" : "groupe" manquant`)
    if (!existe(cheminPolice(p.licence))) erreurs.push(`police "${p.id}" : licence ${p.licence} introuvable`)
    for (const f of p.fichiers ?? []) {
      if (!existe(cheminPolice(f.fichier))) erreurs.push(`police "${p.id}" : fichier ${f.fichier} introuvable`)
    }
    if (!p.fichiers?.length) erreurs.push(`police "${p.id}" : aucun fichier`)
  }
  for (const l of m.logos) {
    verifierCommun('logo', l)
    for (const f of [l.apercu, ...(l.telechargements ?? [])]) {
      if (!existe(cheminLogo(f))) erreurs.push(`logo "${l.id}" : fichier ${f} introuvable`)
    }
    if (!hex.test(l.fond)) erreurs.push(`logo "${l.id}" : fond "${l.fond}" n'est pas un code #rrggbb`)
  }
  for (const i of m.images) {
    verifierCommun('image', i)
    if (!existe(cheminImage(i.fichier))) erreurs.push(`image "${i.id}" : fichier ${i.fichier} introuvable`)
  }
  return erreurs
}
