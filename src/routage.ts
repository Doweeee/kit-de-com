// Routage par hash (#/pause-ia/couleurs) : fonctionne sur GitHub Pages sans
// configuration, et chaque page a une adresse stable.

export function segments(): string[] {
  return window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
}
