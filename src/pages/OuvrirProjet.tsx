import { useState } from 'react'
import { t } from '../i18n'
import type { Manifeste } from '../bibliotheque'
import { ouvrirProjet } from '../projet'

// Bouton « Ouvrir un projet enregistré » : lit un fichier de projet et
// l'ouvre dans l'éditeur (#/projet).
export function OuvrirProjet({ manifeste }: { manifeste: Manifeste }) {
  const [erreur, setErreur] = useState('')
  return (
    <div className="ouvrir-projet">
      <label className="bouton">
        {t('projet.ouvrir')}
        <input
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const fichier = e.target.files?.[0]
            e.target.value = ''
            if (!fichier) return
            setErreur('')
            try {
              await ouvrirProjet(fichier, manifeste)
            } catch (err) {
              setErreur((err as Error).message)
            }
          }}
        />
      </label>
      {erreur && <p role="alert" className="note message">{erreur}</p>}
    </div>
  )
}
