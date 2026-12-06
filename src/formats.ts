// Formats proposés pour « Partir de zéro », en millimètres, en portrait.
export type FormatDepart = { id: string; nom: string; largeur: number; hauteur: number }

export const FORMATS_DEPART: FormatDepart[] = [
  { id: 'flyer', nom: 'Flyer 15,2 × 21,4 cm', largeur: 152, hauteur: 214 },
  { id: 'flyer-a5', nom: 'Flyer A5', largeur: 148, hauteur: 210 },
  { id: 'one-pager', nom: 'One pager A4', largeur: 210, hauteur: 297 },
  { id: 'affiche-a3', nom: 'Affiche A3', largeur: 297, hauteur: 420 },
  { id: 'affiche-a2', nom: 'Affiche A2', largeur: 420, hauteur: 594 },
  { id: 'panneau', nom: 'Panneau de manifestation 40 × 60 cm', largeur: 400, hauteur: 600 },
]
