import { t } from '../i18n'

export function Accueil() {
  return (
    <main>
      <h1>{t('accueil.titre')}</h1>
      <p>{t('accueil.intro')}</p>
      <p className="note">{t('accueil.enConstruction')}</p>
      <ul className="liens-charte">
        <li><a href="#/couleurs">{t('nav.couleurs')}</a></li>
        <li><a href="#/polices">{t('nav.polices')}</a></li>
        <li><a href="#/logos">{t('nav.logos')}</a></li>
      </ul>
      <p className="note"><a href="#/test-export">{t('accueil.testExport')}</a></p>
    </main>
  )
}
