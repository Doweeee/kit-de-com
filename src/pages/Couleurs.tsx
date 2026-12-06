import { useState } from 'react'
import { t } from '../i18n'
import type { Manifeste } from '../bibliotheque'

function enRvb(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
}

async function copierTexte(valeur: string) {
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
}

// Chaque groupe de couleurs est une section dépliante ; la première est
// ouverte. Le bouton du titre copie tous les codes du groupe d'un coup.
export function Couleurs({ manifeste, volet }: { manifeste: Manifeste; volet: string }) {
  const [copie, setCopie] = useState('')

  async function copier(valeur: string) {
    await copierTexte(valeur)
    setCopie(valeur)
    setTimeout(() => setCopie((c) => (c === valeur ? '' : c)), 1500)
  }

  const couleurs = manifeste.couleurs.filter((c) => c.volets.includes(volet))
  const groupes = [...new Set(couleurs.map((c) => c.groupe))]

  return (
    <>
      <p className="note">{t('couleurs.intro')}</p>
      {groupes.map((groupe, i) => {
        const duGroupe = couleurs.filter((c) => c.groupe === groupe)
        const tous = duGroupe.map((c) => c.hex).join(' ')
        return (
          <details key={groupe} className="groupe" open={i === 0}>
            <summary>
              <h2>{groupe}</h2>
              <span className="nuancier" aria-hidden="true">
                {duGroupe.map((c) => (
                  <span key={c.id} style={{ background: c.hex }} />
                ))}
              </span>
              <button
                type="button"
                className="copier-tout"
                onClick={(e) => {
                  e.preventDefault()
                  copier(tous)
                }}
                aria-label={t('couleurs.copierGroupe', { groupe })}
                title={t('couleurs.copierGroupe', { groupe })}
              >
                {copie === tous ? t('couleurs.copie') : <IconeCopier />}
              </button>
            </summary>
            <ul className="grille">
              {duGroupe.map((c) => {
                const rvb = `rgb(${enRvb(c.hex)})`
                return (
                  <li key={c.id} className="carte">
                    <div className="nuance" style={{ background: c.hex }} />
                    <div className="carte-corps">
                      <h3>{c.nom}</h3>
                      <p className="codes">
                        <button type="button" onClick={() => copier(c.hex)} aria-label={t('couleurs.copierHex', { valeur: c.hex })}>
                          {copie === c.hex ? t('couleurs.copie') : c.hex}
                        </button>
                        <button type="button" onClick={() => copier(rvb)} aria-label={t('couleurs.copierRvb', { valeur: enRvb(c.hex) })}>
                          {copie === rvb ? t('couleurs.copie') : `RVB ${enRvb(c.hex)}`}
                        </button>
                      </p>
                      <p className="note">{c.usage}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </details>
        )
      })}
    </>
  )
}

function IconeCopier() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </svg>
  )
}
