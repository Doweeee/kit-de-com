import { t } from '../i18n'
import { cheminLogo, type Logo, type Manifeste } from '../bibliotheque'
import { telecharger } from '../export'

const LARGEUR_PNG = 2000

// Convertit un SVG en PNG de 2000 px de large, fond transparent.
async function telechargerPng(url: string, logo: Logo) {
  const image = new Image()
  image.src = url
  await image.decode()
  const hauteur = Math.round((image.naturalHeight / image.naturalWidth) * LARGEUR_PNG)
  const canevas = document.createElement('canvas')
  canevas.width = LARGEUR_PNG
  canevas.height = hauteur
  canevas.getContext('2d')!.drawImage(image, 0, 0, LARGEUR_PNG, hauteur)
  canevas.toBlob((blob) => blob && telecharger(blob, `${logo.id}.png`), 'image/png')
}

const extension = (fichier: string) => fichier.split('.').pop()!.toLowerCase()

export function Logos({ manifeste, volet }: { manifeste: Manifeste; volet: string }) {
  const logos = manifeste.logos.filter((l) => l.volets.includes(volet))
  const base = `${import.meta.env.BASE_URL}bibliotheque/`

  if (!logos.length) return <p className="note">{t('logos.aucun')}</p>

  return (
    <>
      <p className="note">{t('logos.intro')}</p>
      <ul className="grille">
        {logos.map((l) => (
          <li key={l.id} className="carte">
            <div className="apercu-logo" style={{ background: l.fond }}>
              <img src={base + cheminLogo(l.apercu)} alt={l.nom} />
            </div>
            <div className="carte-corps">
              <h3>{l.nom}</h3>
              {l.note && <p className="note">{l.note}</p>}
              <p className="actions">
                {l.telechargements.map((f) => (
                  <a key={f} href={base + cheminLogo(f)} download>
                    {t('logos.telecharger', { format: extension(f).toUpperCase() })}
                  </a>
                ))}
                {l.telechargements
                  .filter((f) => extension(f) === 'svg')
                  .map((f) => (
                    <button key={`png-${f}`} type="button" onClick={() => telechargerPng(base + cheminLogo(f), l)}>
                      {t('logos.pngGenere')}
                    </button>
                  ))}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
