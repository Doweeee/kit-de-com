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
      {groupes.map((groupe) => (
        <section key={groupe}>
          <h2>{groupe}</h2>
          <ul className="grille">
            {couleurs
              .filter((c) => c.groupe === groupe)
              .map((c) => {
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
        </section>
      ))}
    </>
  )
}
