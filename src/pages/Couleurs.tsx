import { useState } from 'react'
import { t } from '../i18n'
import { Filtres, filtrer } from '../filtres'
import { useManifeste } from '../useManifeste'
import { Chargement } from './Chargement'

function enRvb(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
}

export function Couleurs() {
  const { manifeste, erreur } = useManifeste()
  const [copie, setCopie] = useState('')
  if (!manifeste) return <Chargement erreur={erreur} />

  async function copier(valeur: string) {
    try {
      await navigator.clipboard.writeText(valeur)
    } catch {
      // Certains navigateurs refusent l'accès au presse-papiers : on passe
      // alors par une zone de texte temporaire et la commande de copie.
      const zone = document.createElement('textarea')
      zone.value = valeur
      document.body.appendChild(zone)
      zone.select()
      document.execCommand('copy')
      zone.remove()
    }
    setCopie(valeur)
    setTimeout(() => setCopie((c) => (c === valeur ? '' : c)), 1500)
  }

  const couleurs = filtrer(manifeste.couleurs)
  return (
    <main>
      <h1>{t('couleurs.titre')}</h1>
      <p className="note">{t('couleurs.intro')}</p>
      <Filtres volets={manifeste.volets} elements={manifeste.couleurs} />
      <ul className="grille">
        {couleurs.map((c) => (
          <li key={c.id} className="carte">
            <div className="nuance" style={{ background: c.hex }} />
            <div className="carte-corps">
              <h2>{c.nom}</h2>
              <p className="codes">
                <button type="button" onClick={() => copier(c.hex)} aria-label={t('couleurs.copierHex', { valeur: c.hex })}>
                  {copie === c.hex ? t('couleurs.copie') : c.hex}
                </button>
                <button type="button" onClick={() => copier(`rgb(${enRvb(c.hex)})`)} aria-label={t('couleurs.copierRvb', { valeur: enRvb(c.hex) })}>
                  {copie === `rgb(${enRvb(c.hex)})` ? t('couleurs.copie') : `RVB ${enRvb(c.hex)}`}
                </button>
              </p>
              <p className="note">{c.usage}</p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  )
}
