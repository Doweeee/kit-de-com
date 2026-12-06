import { useEffect, useRef, useState } from 'react'
import { Canvas, Textbox, type FabricObject } from 'fabric'
import { t } from '../i18n'
import type { Manifeste } from '../bibliotheque'
import { exporterImage, exporterPdf, telecharger } from '../export'
import { chargerPolices } from '../polices'
import { ajuster, chargerTemplate, dessinerPage, taillesExport } from '../rendu'
import type { ElementTexte, Template } from '../template'

type Texte = { objet: Textbox; element: ElementTexte; canvas: Canvas }
// Une zone éditable et ses copies liées (`copieDe`), modifiées ensemble.
type Zone = Texte & { copies: Texte[] }

// Remplace le texte en ne touchant qu'à la partie modifiée, pour que les mots
// mis en valeur (couleur, gras) gardent leur style.
function remplacerTexte(objet: Textbox, nouveau: string) {
  const ancien = objet.text ?? ''
  let debut = 0
  while (debut < ancien.length && debut < nouveau.length && ancien[debut] === nouveau[debut]) debut++
  let fin = 0
  while (fin < ancien.length - debut && fin < nouveau.length - debut && ancien[ancien.length - 1 - fin] === nouveau[nouveau.length - 1 - fin]) fin++
  if (ancien.length - fin > debut) objet.removeChars(debut, ancien.length - fin)
  const insere = nouveau.slice(debut, nouveau.length - fin)
  if (insere) objet.insertChars(insere, undefined, debut)
}

// Fabric élargit un texte quand un mot ne tient pas, sans le réduire ensuite :
// on repart de la largeur du template, puis on recalcule la mise en page.
function remettreEnPage({ objet, element }: Texte) {
  objet.set({ width: element.largeur / (element.etirement ?? 1) })
  objet.initDimensions()
  objet.setCoords()
}

// Applique les modifications à la zone, puis recopie le résultat (texte,
// styles, taille, couleur) dans ses copies liées.
function appliquer(zone: Zone, proprietes: { text?: string; fontSize?: number; fill?: string }) {
  const { text, ...reste } = proprietes
  if (text !== undefined) remplacerTexte(zone.objet, text)
  zone.objet.set(reste)
  remettreEnPage(zone)
  for (const copie of zone.copies) {
    copie.objet.set({
      text: zone.objet.text,
      styles: structuredClone(zone.objet.styles),
      fontSize: zone.objet.fontSize,
      fill: zone.objet.fill,
    })
    remettreEnPage(copie)
    copie.canvas.requestRenderAll()
  }
  zone.canvas.requestRenderAll()
}

// Éditeur en mode contraint : seuls les textes marqués éditables se
// modifient (texte, taille, couleur parmi celles du volet). Le reste du
// template est verrouillé. Les pages sont affichées les unes sous les autres.
export function Editeur({ manifeste, id }: { manifeste: Manifeste; id: string }) {
  const refScene = useRef<HTMLDivElement>(null)
  const refsCanvas = useRef<(HTMLCanvasElement | null)[]>([])
  const [template, setTemplate] = useState<Template | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [canevas, setCanevas] = useState<Canvas[]>([])
  const [zones, setZones] = useState<Zone[]>([])
  const [active, setActive] = useState<Zone | null>(null)
  const [, setVersion] = useState(0)
  const [occupe, setOccupe] = useState(false)
  const rafraichir = () => setVersion((v) => v + 1)

  useEffect(() => {
    let annule = false
    Promise.all([chargerTemplate(id), chargerPolices(manifeste)]).then(
      ([tpl]) => !annule && setTemplate(tpl),
      (e: Error) => !annule && setErreur(e.message),
    )
    return () => {
      annule = true
    }
  }, [id, manifeste])

  useEffect(() => {
    if (!template) return
    const liste = template.pages.map(
      (_, i) => new Canvas(refsCanvas.current[i]!, { selectionColor: 'transparent', selection: false }),
    )
    let annule = false
    Promise.all(template.pages.map((page, i) => dessinerPage(liste[i], page, true))).then((parPage) => {
      if (annule) return
      const largeur = refScene.current!.clientWidth
      liste.forEach((c) => ajuster(c, template.format, largeur, Math.max(320, window.innerHeight * 0.75)))

      const textes: Texte[] = []
      parPage.forEach((elements, i) =>
        elements.forEach((element, objet) => {
          if (element.type === 'texte' && objet instanceof Textbox) textes.push({ objet, element, canvas: liste[i] })
        }),
      )
      const lesZones: Zone[] = textes
        .filter((x) => x.element.editable)
        .map((x) => ({ ...x, copies: textes.filter((c) => c.element.copieDe === x.element.id) }))
      setZones(lesZones)

      const trouver = (o?: FabricObject) => lesZones.find((z) => z.objet === o) ?? null
      for (const c of liste) {
        const selectionner = (o?: FabricObject) => {
          // Une seule zone active à la fois, toutes pages confondues.
          for (const autre of liste) if (autre !== c) { autre.discardActiveObject(); autre.requestRenderAll() }
          setActive(trouver(o))
        }
        c.on('selection:created', (e) => selectionner(e.selected?.[0]))
        c.on('selection:updated', (e) => selectionner(e.selected?.[0]))
        c.on('selection:cleared', () => setActive((a) => (a?.canvas === c ? null : a)))
        c.on('text:changed', (e) => {
          const zone = trouver(e.target)
          if (zone) appliquer(zone, {})
          rafraichir()
        })
      }
      setCanevas(liste)
    })
    return () => {
      annule = true
      liste.forEach((c) => c.dispose())
    }
  }, [template])

  if (erreur) return <main><p role="alert">{erreur}</p></main>
  const volet = manifeste.volets.find((v) => v.id === template?.volet)
  const couleurs = manifeste.couleurs.filter((c) => c.volets.includes(template?.volet ?? ''))

  function modifier(proprietes: { text?: string; fontSize?: number; fill?: string }) {
    if (!active) return
    appliquer(active, proprietes)
    rafraichir()
  }

  function choisir(zone: Zone) {
    for (const c of canevas) if (c !== zone.canvas) { c.discardActiveObject(); c.requestRenderAll() }
    zone.canvas.setActiveObject(zone.objet)
    zone.canvas.requestRenderAll()
    zone.canvas.getElement().scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    setActive(zone)
  }

  async function exporter(type: 'png' | 'jpeg' | 'pdf') {
    if (!canevas.length || !template) return
    setOccupe(true)
    const scene = { largeur: template.format.largeur, hauteur: template.format.hauteur }
    const tailles = taillesExport(template.format)
    if (type === 'pdf') {
      telecharger(await exporterPdf(canevas, scene, tailles.pdfPt[0], tailles.pdfPt[1], tailles.pdfPx), `${template.id}.pdf`)
    } else {
      // Une image par page.
      for (const [i, c] of canevas.entries()) {
        const blob = await exporterImage(c, scene, tailles.imagePx, type === 'png' ? 'image/png' : 'image/jpeg')
        const suffixe = canevas.length > 1 ? `-page-${i + 1}` : ''
        telecharger(blob, `${template.id}${suffixe}.${type === 'jpeg' ? 'jpg' : 'png'}`)
      }
    }
    setOccupe(false)
  }

  const apercuTexte = (z: Zone) => {
    const texte = z.objet.text ?? ''
    return texte.length > 40 ? `${texte.slice(0, 40)}...` : texte
  }
  const taille = active ? Number(active.objet.fontSize) : 0
  const unite = template?.format.unite === 'mm' ? 'mm' : 'px'
  const nbPages = template?.pages.length ?? 0

  return (
    <main className="editeur">
      <p className="fil">
        {volet && <a href={`#/${volet.id}`}>{volet.nom}</a>} / {template?.titre ?? t('chargement.enCours')}
      </p>
      <div className="editeur-corps">
        <div className="scene pages" ref={refScene}>
          {template?.pages.map((_, i) => (
            <figure key={i} className="page">
              <canvas ref={(el) => { refsCanvas.current[i] = el }} />
              {nbPages > 1 && <figcaption className="note">{t('editeur.page', { numero: String(i + 1), total: String(nbPages) })}</figcaption>}
            </figure>
          ))}
        </div>
        <aside className="panneau">
          <h2>{t('editeur.zones')}</h2>
          <p className="note">{t('editeur.aide')}</p>
          <ul className="zones">
            {zones.map((z) => (
              <li key={z.element.id}>
                <button type="button" aria-pressed={active === z} onClick={() => choisir(z)}>
                  {apercuTexte(z)}
                </button>
              </li>
            ))}
          </ul>

          {active && (
            <div className="reglages">
              <label>
                {t('editeur.texte')}
                <textarea rows={4} value={active.objet.text} onChange={(e) => modifier({ text: e.target.value })} />
              </label>
              <label>
                {t('editeur.taille', { valeur: String(Math.round(taille * 10) / 10), unite })}
                <input
                  type="range"
                  min={active.element.taille * 0.3}
                  max={active.element.taille * 2}
                  step={active.element.taille / 100}
                  value={taille}
                  onChange={(e) => modifier({ fontSize: Number(e.target.value) })}
                />
              </label>
              <fieldset>
                <legend>{t('editeur.couleur')}</legend>
                <div className="pastilles">
                  {couleurs.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="pastille-couleur"
                      style={{ background: c.hex }}
                      title={`${c.nom} ${c.hex}`}
                      aria-label={`${c.nom} ${c.hex}`}
                      aria-pressed={String(active.objet.fill).toLowerCase() === c.hex.toLowerCase()}
                      onClick={() => modifier({ fill: c.hex })}
                    />
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          <h2>{t('editeur.telecharger')}</h2>
          <p className="actions">
            <button type="button" disabled={!canevas.length || occupe} onClick={() => exporter('png')}>PNG</button>
            <button type="button" disabled={!canevas.length || occupe} onClick={() => exporter('jpeg')}>JPEG</button>
            <button type="button" disabled={!canevas.length || occupe} onClick={() => exporter('pdf')}>PDF</button>
          </p>
          {nbPages > 1 && <p className="note">{t('editeur.exportPages')}</p>}
          {occupe && <p className="note" aria-live="polite">{t('editeur.exportEnCours')}</p>}
        </aside>
      </div>
    </main>
  )
}
