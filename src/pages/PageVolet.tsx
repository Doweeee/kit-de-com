import { t } from '../i18n'
import type { Manifeste, Volet } from '../bibliotheque'
import { Couleurs } from './Couleurs'
import { Logos } from './Logos'
import { Polices } from './Polices'

const ONGLETS = ['couleurs', 'polices', 'logos'] as const
type Onglet = (typeof ONGLETS)[number]

// Page d'un volet (Pause IA ou Fresque) : onglets Couleurs, Polices, Logos.
// #/pause-ia ouvre le premier onglet.
export function PageVolet({ manifeste, volet, onglet }: { manifeste: Manifeste; volet: Volet; onglet?: string }) {
  const actif: Onglet = ONGLETS.includes(onglet as Onglet) ? (onglet as Onglet) : 'couleurs'
  const props = { manifeste, volet: volet.id }

  return (
    <main>
      <h1>{volet.nom}</h1>
      <nav className="onglets" aria-label={t('volet.onglets')}>
        {ONGLETS.map((o) => (
          <a key={o} href={`#/${volet.id}/${o}`} aria-current={o === actif ? 'page' : undefined}>
            {t(`onglet.${o}`)}
          </a>
        ))}
      </nav>
      {actif === 'couleurs' && <Couleurs {...props} />}
      {actif === 'polices' && <Polices {...props} />}
      {actif === 'logos' && <Logos {...props} />}
    </main>
  )
}
