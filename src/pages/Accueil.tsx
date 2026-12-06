import { t } from '../i18n'

export function Accueil() {
  return (
    <main>
      <h1>{t('accueil.titre')}</h1>
      <p>{t('accueil.intro')}</p>
      <p className="note">{t('accueil.enConstruction')}</p>
    </main>
  )
}
