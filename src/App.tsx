import { useEffect, useState } from 'react'
import { t } from './i18n'
import { Accueil } from './pages/Accueil'
import { APropos } from './pages/APropos'
import { TestExport } from './pages/TestExport'

// Routage par hash (#/a-propos) : fonctionne sur GitHub Pages sans configuration.
function cheminCourant(): string {
  return window.location.hash.replace(/^#/, '') || '/'
}

export function App() {
  const [chemin, setChemin] = useState(cheminCourant)

  useEffect(() => {
    const surChangement = () => setChemin(cheminCourant())
    window.addEventListener('hashchange', surChangement)
    return () => window.removeEventListener('hashchange', surChangement)
  }, [])

  let page
  if (chemin === '/') page = <Accueil />
  else if (chemin === '/a-propos') page = <APropos />
  else if (chemin === '/test-export') page = <TestExport />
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
          <a href="#/">{t('nav.accueil')}</a>
          <a href="#/test-export">{t('nav.testExport')}</a>
          <a href="#/a-propos">{t('nav.aPropos')}</a>
        </nav>
      </header>
      {page}
    </>
  )
}
