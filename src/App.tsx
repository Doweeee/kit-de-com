import { useEffect, useState } from 'react'
import { t } from './i18n'
import { cheminCourant } from './routage'
import { Accueil } from './pages/Accueil'
import { APropos } from './pages/APropos'
import { Couleurs } from './pages/Couleurs'
import { Logos } from './pages/Logos'
import { Polices } from './pages/Polices'
import { TestExport } from './pages/TestExport'

const PAGES: Record<string, () => React.ReactNode> = {
  '/': () => <Accueil />,
  '/couleurs': () => <Couleurs />,
  '/polices': () => <Polices />,
  '/logos': () => <Logos />,
  '/a-propos': () => <APropos />,
  '/test-export': () => <TestExport />,
}

export function App() {
  // On suit le hash complet (chemin et filtres) pour redessiner à chaque changement.
  const [, setHash] = useState(window.location.hash)

  useEffect(() => {
    const surChangement = () => setHash(window.location.hash)
    window.addEventListener('hashchange', surChangement)
    return () => window.removeEventListener('hashchange', surChangement)
  }, [])

  const page = PAGES[cheminCourant()]

  return (
    <>
      <header className="entete">
        <a href="#/" className="marque">
          <img src={`${import.meta.env.BASE_URL}bibliotheque/logos/picto-blanc-et-noir.svg`} alt="" width={28} height={28} />
          {t('site.titre')}
        </a>
        <nav>
          <a href="#/couleurs">{t('nav.couleurs')}</a>
          <a href="#/polices">{t('nav.polices')}</a>
          <a href="#/logos">{t('nav.logos')}</a>
          <a href="#/a-propos">{t('nav.aPropos')}</a>
        </nav>
      </header>
      {page ? (
        page()
      ) : (
        <main>
          <h1>{t('introuvable.titre')}</h1>
          <a href="#/">{t('introuvable.retour')}</a>
        </main>
      )}
    </>
  )
}
