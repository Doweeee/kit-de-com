import { useEffect, useState } from 'react'
import { t } from './i18n'
import { segments } from './routage'
import { useManifeste } from './useManifeste'
import { Accueil } from './pages/Accueil'
import { APropos } from './pages/APropos'
import { Chargement } from './pages/Chargement'
import { Editeur } from './pages/Editeur'
import liste from 'virtual:liste-templates'
import { PageVolet } from './pages/PageVolet'
import { OuvrirProjet } from './pages/OuvrirProjet'
import { lireProjetOuvert } from './projet'

export function App() {
  // On suit le hash pour redessiner à chaque changement de page.
  const [, setHash] = useState(window.location.hash)
  useEffect(() => {
    const surChangement = () => setHash(window.location.hash)
    window.addEventListener('hashchange', surChangement)
    return () => window.removeEventListener('hashchange', surChangement)
  }, [])

  const { manifeste, erreur } = useManifeste()
  const [premier, second] = segments()
  const volet = manifeste?.volets.find((v) => v.id === premier)
  // Volet mis en avant dans le menu : celui de la page, ou celui du modèle ouvert.
  const projet = premier === 'projet' ? lireProjetOuvert() : null
  const voletActif = premier === 'modele' ? liste.find((m) => m.id === second)?.volet : projet ? projet.document.volet : premier

  let page
  if (!manifeste) page = <Chargement erreur={erreur} />
  else if (!premier) page = <Accueil manifeste={manifeste} />
  else if (volet) page = <PageVolet manifeste={manifeste} volet={volet} onglet={second} />
  else if (premier === 'a-propos') page = <APropos />
  else if (premier === 'modele' && second) page = <Editeur key={second} manifeste={manifeste} id={second} />
  else if (premier === 'projet')
    page = projet ? (
      <Editeur key={`projet-${projet.numero}`} manifeste={manifeste} document={projet.document} />
    ) : (
      <main>
        <p>{t('projet.aucun')}</p>
        <OuvrirProjet manifeste={manifeste} />
      </main>
    )
  else
    page = (
      <main>
        <h1>{t('introuvable.titre')}</h1>
        <a href="#/">{t('introuvable.retour')}</a>
      </main>
    )

  return (
    <>
      <header className="entete">
        <a href="#/" className="marque">
          <img src={`${import.meta.env.BASE_URL}bibliotheque/logos/picto-blanc-et-noir.svg`} alt="" width={28} height={28} />
          {t('site.titre')}
        </a>
        <nav>
          {manifeste?.volets.map((v) => (
            <a key={v.id} href={`#/${v.id}`} aria-current={voletActif === v.id ? 'page' : undefined}>
              {v.nom}
            </a>
          ))}
          <a href="#/a-propos" aria-current={premier === 'a-propos' ? 'page' : undefined}>
            {t('nav.aPropos')}
          </a>
        </nav>
      </header>
      {page}
    </>
  )
}
