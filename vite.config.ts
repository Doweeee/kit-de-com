import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { migrer, valider } from './src/bibliotheque'

const DOSSIER_BIBLIOTHEQUE = join(__dirname, 'public', 'bibliotheque')

// Vérifie le manifeste de la bibliothèque à chaque construction et au
// lancement du serveur de développement : une erreur arrête tout, avec la liste
// des problèmes, au lieu de publier un site cassé.
function validerBibliotheque(): Plugin {
  return {
    name: 'valider-bibliotheque',
    buildStart() {
      const fichier = join(DOSSIER_BIBLIOTHEQUE, 'manifeste.json')
      let erreurs: string[]
      try {
        const manifeste = migrer(JSON.parse(readFileSync(fichier, 'utf8')))
        erreurs = valider(manifeste, (chemin) => existsSync(join(DOSSIER_BIBLIOTHEQUE, chemin)))
      } catch (e) {
        erreurs = [(e as Error).message]
      }
      if (erreurs.length) {
        throw new Error(`Manifeste de la bibliothèque invalide (${fichier}) :\n- ${erreurs.join('\n- ')}`)
      }
    },
  }
}

// Le site est servi sous https://doweeee.github.io/kit-de-com/
export default defineConfig({
  base: '/kit-de-com/',
  plugins: [react(), validerBibliotheque()],
})
