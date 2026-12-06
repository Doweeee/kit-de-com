import { t } from './i18n'
import type { Volet } from './bibliotheque'
import { naviguer, parametres } from './routage'

// Filtres par volet et par étiquette. Ils sont gardés dans l'adresse
// (#/couleurs?volet=fresque&etiquette=cartes) pour qu'un lien filtré puisse
// être partagé.

type Filtrable = { volets: string[]; etiquettes: string[] }

export function lireFiltres() {
  const p = parametres()
  return { volet: p.get('volet') ?? '', etiquette: p.get('etiquette') ?? '' }
}

export function filtrer<T extends Filtrable>(elements: T[]): T[] {
  const { volet, etiquette } = lireFiltres()
  return elements.filter(
    (e) => (!volet || e.volets.includes(volet)) && (!etiquette || e.etiquettes.includes(etiquette)),
  )
}

function changer(cle: 'volet' | 'etiquette', valeur: string) {
  const p = parametres()
  if (valeur) p.set(cle, valeur)
  else p.delete(cle)
  naviguer(p)
}

export function Filtres({ volets, elements }: { volets: Volet[]; elements: Filtrable[] }) {
  const { volet, etiquette } = lireFiltres()
  const etiquettes = [...new Set(elements.flatMap((e) => e.etiquettes))].sort()

  return (
    <div className="filtres">
      <fieldset>
        <legend>{t('filtres.volet')}</legend>
        <Puce actif={!volet} onClick={() => changer('volet', '')}>{t('filtres.tous')}</Puce>
        {volets.map((v) => (
          <Puce key={v.id} actif={volet === v.id} onClick={() => changer('volet', v.id)}>{v.nom}</Puce>
        ))}
      </fieldset>
      {etiquettes.length > 1 && (
        <fieldset>
          <legend>{t('filtres.etiquette')}</legend>
          <Puce actif={!etiquette} onClick={() => changer('etiquette', '')}>{t('filtres.toutes')}</Puce>
          {etiquettes.map((e) => (
            <Puce key={e} actif={etiquette === e} onClick={() => changer('etiquette', e)}>{e}</Puce>
          ))}
        </fieldset>
      )}
    </div>
  )
}

function Puce({ actif, onClick, children }: { actif: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className="puce" aria-pressed={actif} onClick={onClick}>
      {children}
    </button>
  )
}
