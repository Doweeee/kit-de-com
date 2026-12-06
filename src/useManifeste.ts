import { useEffect, useState } from 'react'
import { migrer, type Manifeste } from './bibliotheque'

// Le manifeste est lu une seule fois, puis partagé par toutes les pages.
let promesse: Promise<Manifeste> | null = null

function chargerManifeste(): Promise<Manifeste> {
  promesse ??= fetch(`${import.meta.env.BASE_URL}bibliotheque/manifeste.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`Manifeste introuvable (erreur ${r.status}).`)
      return r.json()
    })
    .then(migrer)
  return promesse
}

export function useManifeste(): { manifeste: Manifeste | null; erreur: string | null } {
  const [manifeste, setManifeste] = useState<Manifeste | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  useEffect(() => {
    chargerManifeste().then(setManifeste, (e: Error) => setErreur(e.message))
  }, [])
  return { manifeste, erreur }
}
