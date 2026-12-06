import { cheminPolice, type Manifeste } from './bibliotheque'

// Charge toutes les polices du manifeste. Le canevas doit attendre leur
// chargement avant de dessiner du texte, sinon il utilise une police de secours.
// Une police déjà chargée ne l'est pas deux fois.
const chargees = new Map<string, Promise<void>>()

export function chargerPolices(manifeste: Manifeste): Promise<void> {
  const promesses = manifeste.polices.flatMap((p) =>
    p.fichiers.map((f) => {
      if (!chargees.has(f.fichier)) {
        const url = `${import.meta.env.BASE_URL}bibliotheque/${cheminPolice(f.fichier)}`
        const police = new FontFace(p.famille, `url(${url})`, { weight: String(f.poids), style: f.style })
        chargees.set(
          f.fichier,
          police.load().then((chargee) => {
            document.fonts.add(chargee)
          }),
        )
      }
      return chargees.get(f.fichier)!
    }),
  )
  return Promise.all(promesses).then(() => undefined)
}
