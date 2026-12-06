// Polices de la charte, auto-hébergées. Le canevas doit attendre leur chargement
// avant de dessiner du texte, sinon il utilise une police de secours.
const POLICES = [
  { famille: 'Saira Condensed', poids: '700', fichier: 'saira-condensed-700.woff2' },
  { famille: 'Libre Franklin', poids: '700', fichier: 'libre-franklin-700.woff2' },
]

export async function chargerPolices(): Promise<void> {
  await Promise.all(
    POLICES.map(async (p) => {
      const url = `${import.meta.env.BASE_URL}bibliotheque/polices/${p.fichier}`
      const police = new FontFace(p.famille, `url(${url})`, { weight: p.poids })
      await police.load()
      document.fonts.add(police)
    }),
  )
}
