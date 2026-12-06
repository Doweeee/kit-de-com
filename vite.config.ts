import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { migrer, valider } from './src/bibliotheque'
import { migrerTemplate, validerTemplate, type ResumeTemplate } from './src/template'

const DOSSIER_BIBLIOTHEQUE = join(__dirname, 'public', 'bibliotheque')
const DOSSIER_TEMPLATES = join(DOSSIER_BIBLIOTHEQUE, 'templates')
const MODULE_TEMPLATES = 'virtual:liste-templates'

const existe = (chemin: string) => existsSync(join(DOSSIER_BIBLIOTHEQUE, chemin))

// Lit et vérifie le manifeste et tous les templates. Toute erreur arrête la
// construction (et le serveur de développement) avec la liste des problèmes,
// au lieu de publier un site cassé. Renvoie le résumé des templates.
function lireBibliotheque(): ResumeTemplate[] {
  const erreurs: string[] = []
  const liste: ResumeTemplate[] = []
  try {
    const manifeste = migrer(JSON.parse(readFileSync(join(DOSSIER_BIBLIOTHEQUE, 'manifeste.json'), 'utf8')))
    erreurs.push(...valider(manifeste, existe))
    const fichiers = existsSync(DOSSIER_TEMPLATES) ? readdirSync(DOSSIER_TEMPLATES).filter((f) => f.endsWith('.json')) : []
    for (const fichier of fichiers) {
      try {
        const t = migrerTemplate(JSON.parse(readFileSync(join(DOSSIER_TEMPLATES, fichier), 'utf8')))
        if (`${t.id}.json` !== fichier) erreurs.push(`templates/${fichier} : l'id "${t.id}" doit être le nom du fichier`)
        erreurs.push(...validerTemplate(t, manifeste, existe))
        liste.push({ id: t.id, titre: t.titre, volet: t.volet, statut: t.statut, etiquettes: t.etiquettes, format: t.format, nbPages: t.pages.length })
      } catch (e) {
        erreurs.push(`templates/${fichier} : ${(e as Error).message}`)
      }
    }
  } catch (e) {
    erreurs.push((e as Error).message)
  }
  if (erreurs.length) throw new Error(`Bibliothèque invalide :\n- ${erreurs.join('\n- ')}`)
  return liste.sort((a, b) => a.titre.localeCompare(b.titre, 'fr'))
}

function bibliotheque(): Plugin {
  return {
    name: 'bibliotheque',
    buildStart() {
      lireBibliotheque()
    },
    resolveId(id) {
      if (id === MODULE_TEMPLATES) return '\0' + MODULE_TEMPLATES
    },
    load(id) {
      if (id === '\0' + MODULE_TEMPLATES) return `export default ${JSON.stringify(lireBibliotheque())}`
    },
    // En développement : un template ajouté ou modifié recharge la page.
    configureServer(serveur) {
      serveur.watcher.add(DOSSIER_BIBLIOTHEQUE)
      serveur.watcher.on('all', (_evenement, chemin) => {
        if (!chemin.startsWith(DOSSIER_BIBLIOTHEQUE) || !chemin.endsWith('.json')) return
        const module = serveur.moduleGraph.getModuleById('\0' + MODULE_TEMPLATES)
        if (module) serveur.moduleGraph.invalidateModule(module)
        serveur.ws.send({ type: 'full-reload' })
      })
    },
  }
}

// Le site est servi sous https://doweeee.github.io/kit-de-com/
export default defineConfig({
  base: '/kit-de-com/',
  plugins: [react(), bibliotheque()],
})
