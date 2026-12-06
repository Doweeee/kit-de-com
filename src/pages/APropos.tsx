import { t } from '../i18n'

export function APropos() {
  return (
    <main>
      <h1>{t('aPropos.titre')}</h1>
      <p>{t('aPropos.texte')}</p>
      <p>
        <a href="https://github.com/Doweeee/kit-de-com">{t('aPropos.code')}</a>
      </p>
    </main>
  )
}
