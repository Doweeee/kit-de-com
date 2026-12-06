import { useEffect, useState } from 'react'
import { t } from '../i18n'
import type { Manifeste } from '../bibliotheque'
import { chargerPolices } from '../polices'

export function Polices({ manifeste, volet }: { manifeste: Manifeste; volet: string }) {
  const [pretes, setPretes] = useState(false)

  useEffect(() => {
    chargerPolices(manifeste).then(() => setPretes(true))
  }, [manifeste])

  return (
    <>
      <p className="note">{t('polices.intro')}</p>
      {!pretes && <p className="note">{t('chargement.enCours')}</p>}
      {manifeste.polices
        .filter((p) => p.volets.includes(volet))
        .map((p) => {
          const graisses = p.fichiers.map((f) => (f.style === 'italic' ? `${f.poids} ${t('polices.italique')}` : String(f.poids)))
          const principal = p.fichiers.find((f) => f.style === 'normal') ?? p.fichiers[0]
          return (
            <section key={p.id} className="police">
              <h2>{p.famille}</h2>
              <p className="specimen" style={{ fontFamily: `"${p.famille}"`, fontWeight: principal.poids }}>
                {t('polices.specimen')}
              </p>
              <p className="note">
                {t('polices.graisses', { liste: graisses.join(', ') })}
                {' · '}
                <a href={`https://fonts.google.com/specimen/${p.famille.replace(/ /g, '+')}`}>{t('polices.telecharger')}</a>
              </p>
            </section>
          )
        })}
    </>
  )
}
