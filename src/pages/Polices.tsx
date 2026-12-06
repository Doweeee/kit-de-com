import { useEffect, useState } from 'react'
import { t } from '../i18n'
import { cheminPolice } from '../bibliotheque'
import { Filtres, filtrer } from '../filtres'
import { chargerPolices } from '../polices'
import { useManifeste } from '../useManifeste'
import { Chargement } from './Chargement'

export function Polices() {
  const { manifeste, erreur } = useManifeste()
  const [pretes, setPretes] = useState(false)

  useEffect(() => {
    if (manifeste) chargerPolices(manifeste).then(() => setPretes(true))
  }, [manifeste])

  if (!manifeste) return <Chargement erreur={erreur} />

  const base = `${import.meta.env.BASE_URL}bibliotheque/`
  return (
    <main>
      <h1>{t('polices.titre')}</h1>
      <p className="note">{t('polices.intro')}</p>
      <Filtres volets={manifeste.volets} elements={manifeste.polices} />
      {!pretes && <p className="note">{t('chargement.enCours')}</p>}
      {filtrer(manifeste.polices).map((p) => (
        <section key={p.id} className="police">
          <h2>{p.famille}</h2>
          <p className="note">
            {p.usage} {manifeste.volets.filter((v) => p.volets.includes(v.id)).map((v) => v.nom).join(', ')}.
          </p>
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
    </main>
  )
}
