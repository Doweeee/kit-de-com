// Routage par hash (#/couleurs?volet=fresque) : fonctionne sur GitHub Pages
// sans configuration, et chaque page a une adresse stable.

function hash() {
  return window.location.hash.replace(/^#/, '') || '/'
}

export function cheminCourant(): string {
  return hash().split('?')[0]
}

export function parametres(): URLSearchParams {
  return new URLSearchParams(hash().split('?')[1] ?? '')
}

export function naviguer(p: URLSearchParams) {
  const requete = p.toString()
  window.location.hash = cheminCourant() + (requete ? `?${requete}` : '')
}
