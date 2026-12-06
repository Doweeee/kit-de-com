import { useEffect, useState } from 'react'
import { StaticCanvas } from 'fabric'
import liste from 'virtual:liste-templates'
import { t } from '../i18n'
import type { Manifeste } from '../bibliotheque'
import { chargerPolices } from '../polices'
import { ajuster, chargerTemplate, dessinerPage } from '../rendu'
import type { ResumeTemplate } from '../template'
import { OuvrirProjet } from './OuvrirProjet'
import { PartirDeZero } from './PartirDeZero'

const TAILLE_VIGNETTE = 260

// Vignette dessinée dans le navigateur à partir du template lui-même : pas
// d'image d'aperçu à tenir à jour.
async function vignette(id: string): Promise<string> {
  const template = await chargerTemplate(id)
  const canvas = new StaticCanvas(document.createElement('canvas'))
  await dessinerPage(canvas, template.pages[0], false)
  ajuster(canvas, template.format, TAILLE_VIGNETTE, TAILLE_VIGNETTE)
  const url = canvas.toDataURL({ format: 'png', multiplier: 2 })
  canvas.dispose()
  return url
}

const decrireFormat = (f: ResumeTemplate['format']) =>
  f.unite === 'mm' ? `${(f.largeur / 10).toLocaleString('fr-FR')} × ${(f.hauteur / 10).toLocaleString('fr-FR')} cm` : `${f.largeur} × ${f.hauteur} px`

export function Modeles({ manifeste, volet }: { manifeste: Manifeste; volet: string }) {
  const modeles = liste.filter((m) => m.volet === volet && m.statut === 'officiel')
  const [images, setImages] = useState<Record<string, string>>({})

  useEffect(() => {
    let annule = false
    chargerPolices(manifeste).then(async () => {
      for (const m of modeles) {
        const url = await vignette(m.id)
        if (!annule) setImages((i) => ({ ...i, [m.id]: url }))
      }
    })
    return () => {
      annule = true
    }
    // La liste des modèles ne change qu'avec le volet.
  }, [manifeste, volet])

  return (
    <>
      <div className="actions-modeles">
        <PartirDeZero volet={volet} />
        <OuvrirProjet manifeste={manifeste} />
      </div>
      <p className="note">{t(modeles.length ? 'modeles.intro' : 'modeles.aucun')}</p>
      <ul className="grille">
        {modeles.map((m) => (
          <li key={m.id} className="carte">
            <a href={`#/modele/${m.id}`} className="lien-modele">
              <div className="apercu-modele">
                {images[m.id] ? <img src={images[m.id]} alt="" /> : <span className="note">{t('chargement.enCours')}</span>}
              </div>
              <div className="carte-corps">
                <h3>{m.titre}</h3>
                <p className="note">{decrireFormat(m.format)}{m.nbPages > 1 && ` · ${t('modeles.pages', { nombre: String(m.nbPages) })}`}</p>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}
