import { useEffect, useState } from 'react'
import { t } from '../i18n'
import { cheminPolice, type Manifeste } from '../bibliotheque'
import { chargerPolices } from '../polices'

export function Polices({ manifeste, volet }: { manifeste: Manifeste; volet: string }) {
  const [pretes, setPretes] = useState(false)

  useEffect(() => {
    chargerPolices(manifeste).then(() => setPretes(true))
  }, [manifeste])

  const base = `${import.meta.env.BASE_URL}bibliotheque/`
  return (
    <>
      <p className="note">{t('polices.intro')}</p>
      {!pretes && <p className="note">{t('chargement.enCours')}</p>}
      {manifeste.polices
        .filter((p) => p.volets.includes(volet))
        .map((p) => (
          <section key={p.id} className="police">
            <h2>{p.famille}</h2>
            <p className="note">{p.usage}</p>
            {p.fichiers.map((f) => (
              <p key={f.fichier} className="specimen" style={{ fontFamily: `"${p.famille}"`, fontWeight: f.poids, fontStyle: f.style }}>
                <span className="note-graisse">
                  {f.poids}
                  {f.style === 'italic' ? ` ${t('polices.italique')}` : ''}
                </span>
                {t('polices.specimen')}
              </p>
            ))}
            <p>
              <a href={`https://fonts.google.com/specimen/${p.famille.replace(/ /g, '+')}`}>{t('polices.telecharger')}</a>
              {' · '}
              <a href={base + cheminPolice(p.licence)}>{t('polices.licence')}</a>
            </p>
          </section>
        ))}
    </>
  )
}
