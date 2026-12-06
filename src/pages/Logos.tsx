import { t } from '../i18n'
import { cheminLogo, type Logo } from '../bibliotheque'
import { telecharger } from '../export'
import { Filtres, filtrer } from '../filtres'
import { useManifeste } from '../useManifeste'
import { Chargement } from './Chargement'

const LARGEUR_PNG = 2000

// Convertit le SVG en PNG de 2000 px de large, fond transparent.
async function telechargerPng(url: string, logo: Logo) {
  const image = new Image()
  image.src = url
  await image.decode()
  const largeur = LARGEUR_PNG
  const hauteur = Math.round((image.naturalHeight / image.naturalWidth) * largeur)
  const canevas = document.createElement('canvas')
  canevas.width = largeur
  canevas.height = hauteur
  canevas.getContext('2d')!.drawImage(image, 0, 0, largeur, hauteur)
  canevas.toBlob((blob) => blob && telecharger(blob, `${logo.id}.png`), 'image/png')
}

export function Logos() {
  const { manifeste, erreur } = useManifeste()
  if (!manifeste) return <Chargement erreur={erreur} />

  const base = `${import.meta.env.BASE_URL}bibliotheque/`
  return (
    <main>
      <h1>{t('logos.titre')}</h1>
      <p className="note">{t('logos.intro')}</p>
      <Filtres volets={manifeste.volets} elements={manifeste.logos} />
      <ul className="grille">
        {filtrer(manifeste.logos).map((l) => {
          const url = base + cheminLogo(l.fichier)
          return (
            <li key={l.id} className="carte">
              <div className="apercu-logo" style={{ background: l.fond }}>
                <img src={url} alt={l.nom} />
              </div>
              <div className="carte-corps">
                <h2>{l.nom}</h2>
                <p className="actions">
                  <a href={url} download={`${l.id}.svg`}>{t('logos.svg')}</a>
                  <button type="button" onClick={() => telechargerPng(url, l)}>{t('logos.png')}</button>
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
