import fr from './locales/fr.json'

type Cle = keyof typeof fr

// Renvoie le texte de l'interface pour une clé, avec remplacement des {variables}.
export function t(cle: Cle, variables: Record<string, string> = {}): string {
  return fr[cle].replace(/\{(\w+)\}/g, (_, nom: string) => variables[nom] ?? '')
}
