import { useRef, useState } from 'react'
import { t } from '../i18n'
import { FORMATS_DEPART } from '../formats'
import { ouvrirDocument } from '../projet'
import type { Template } from '../template'

// « Partir de zéro » : choix d'un format et de l'orientation, puis ouverture
// de l'éditeur sur une page blanche (des pages s'ajoutent ensuite dans l'éditeur).
export function PartirDeZero({ volet }: { volet: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [paysage, setPaysage] = useState(false)

  function ouvrir(id: string) {
    const f = FORMATS_DEPART.find((x) => x.id === id)!
    const [largeur, hauteur] = paysage ? [f.hauteur, f.largeur] : [f.largeur, f.hauteur]
    const document: Template = {
      versionFormat: 2,
      id: `nouveau-${f.id}${paysage ? '-paysage' : ''}`,
      titre: t('zero.titreDocument', { format: f.nom }),
      volet,
      statut: 'prive',
      etiquettes: [],
      format: { largeur, hauteur, unite: 'mm' },
      pages: [{ fond: '#ffffff', elements: [] }],
    }
    ref.current?.close()
    ouvrirDocument(document)
  }

  return (
    <>
      <button type="button" className="principal" onClick={() => ref.current?.showModal()}>{t('zero.bouton')}</button>
      <dialog ref={ref} className="bibliotheque" onClick={(e) => { if (e.target === ref.current) ref.current.close() }}>
        <div className="bibliotheque-entete">
          <h2>{t('zero.titre')}</h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label={t('editeur.fermer')}>×</button>
        </div>
        <p className="actions">
          <label className="case"><input type="checkbox" checked={paysage} onChange={(e) => setPaysage(e.target.checked)} /> {t('zero.paysage')}</label>
        </p>
        <ul className="miniatures formats">
          {FORMATS_DEPART.map((f) => {
            const [l, h] = paysage ? [f.hauteur, f.largeur] : [f.largeur, f.hauteur]
            const echelle = 70 / Math.max(l, h)
            return (
              <li key={f.id}>
                <button type="button" onClick={() => ouvrir(f.id)}>
                  <span className="miniature">
                    <span className="feuille" style={{ width: l * echelle, height: h * echelle }} />
                  </span>
                  <span>{f.nom}</span>
                  <span className="note">{(l / 10).toLocaleString('fr-FR')} × {(h / 10).toLocaleString('fr-FR')} cm</span>
                </button>
              </li>
            )
          })}
        </ul>
      </dialog>
    </>
  )
}
