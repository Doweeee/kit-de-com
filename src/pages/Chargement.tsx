import { t } from '../i18n'

export function Chargement({ erreur }: { erreur: string | null }) {
  return (
    <main>
      <p role={erreur ? 'alert' : undefined}>{erreur ? t('chargement.erreur', { detail: erreur }) : t('chargement.enCours')}</p>
    </main>
  )
}
