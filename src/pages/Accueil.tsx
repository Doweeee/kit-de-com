import { t } from '../i18n'
import type { Manifeste } from '../bibliotheque'

export function Accueil({ manifeste }: { manifeste: Manifeste }) {
  return (
    <main>
      <h1>{t('accueil.titre')}</h1>
      <p>{t('accueil.intro')}</p>
      <ul className="choix-volet">
        {manifeste.volets.map((v) => (
          <li key={v.id}>
            <a href={`#/${v.id}`} className="carte-volet" style={{ borderColor: v.couleur }}>
              <span className="pastille" style={{ background: v.couleur }} aria-hidden="true" />
              <strong>{v.nom}</strong>
              <span className="note">{v.description}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="note">{t('accueil.enConstruction')}</p>
    </main>
  )
}
