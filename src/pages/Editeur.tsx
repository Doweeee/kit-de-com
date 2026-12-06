import { useEffect, useRef, useState } from 'react'
import { Canvas, Textbox, type FabricObject } from 'fabric'
import { t } from '../i18n'
import type { Manifeste } from '../bibliotheque'
import { exporterImage, exporterPdf, telecharger } from '../export'
import { chargerPolices } from '../polices'
import { ajuster, chargerTemplate, dessinerTemplate, taillesExport } from '../rendu'
import type { ElementTexte, Template } from '../template'

type Texte = { objet: Textbox; element: ElementTexte }
// Une zone éditable et ses copies liées (`copieDe`), modifiées ensemble.
type Zone = Texte & { copies: Texte[] }

// Applique les propriétés à la zone et à ses copies. Fabric élargit un texte
// quand un mot ne tient pas, sans le réduire ensuite : on repart de la largeur
// du template, puis on recalcule les retours à la ligne et l'alignement.
function appliquer(zone: Zone, proprietes: Partial<Textbox>) {
  for (const { objet, element } of [zone, ...zone.copies]) {
    objet.set({ ...proprietes, width: element.largeur })
    objet.initDimensions()
    objet.setCoords()
  }
}

// Éditeur en mode contraint : seuls les textes marqués éditables se
// modifient (texte, taille, couleur parmi celles du volet). Le reste du
// template est verrouillé.
export function Editeur({ manifeste, id }: { manifeste: Manifeste; id: string }) {
  const refCanvas = useRef<HTMLCanvasElement>(null)
  const refScene = useRef<HTMLDivElement>(null)
  const [template, setTemplate] = useState<Template | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [canvas, setCanvas] = useState<Canvas | null>(null)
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
    const c = new Canvas(refCanvas.current!, { selectionColor: 'transparent', selection: false })
    let annule = false
    dessinerTemplate(c, template, true).then((elements) => {
      if (annule) return
      const largeur = refScene.current!.clientWidth
      ajuster(c, template.format, largeur, Math.max(320, window.innerHeight * 0.75))
      const textes: Texte[] = []
      elements.forEach((element, objet) => {
        if (element.type === 'texte' && objet instanceof Textbox) textes.push({ objet, element })
      })
      const liste: Zone[] = textes
        .filter((x) => x.element.editable)
        .map((x) => ({ ...x, copies: textes.filter((c) => c.element.copieDe === x.element.id) }))
      setZones(liste)
      const trouver = (o?: FabricObject) => liste.find((z) => z.objet === o) ?? null
      c.on('selection:created', (e) => setActive(trouver(e.selected?.[0])))
      c.on('selection:updated', (e) => setActive(trouver(e.selected?.[0])))
      c.on('selection:cleared', () => setActive(null))
      c.on('text:changed', (e) => {
        const zone = trouver(e.target)
        if (zone) appliquer(zone, { text: zone.objet.text })
        c.requestRenderAll()
        rafraichir()
      })
      setCanvas(c)
    })
    return () => {
      annule = true
      c.dispose()
    }
  }, [template])

  if (erreur) return <main><p role="alert">{erreur}</p></main>
  const volet = manifeste.volets.find((v) => v.id === template?.volet)
  const couleurs = manifeste.couleurs.filter((c) => c.volets.includes(template?.volet ?? ''))

  function modifier(proprietes: Partial<Textbox>) {
    if (!active || !canvas) return
    appliquer(active, proprietes)
    canvas.requestRenderAll()
    rafraichir()
  }

  function choisir(zone: Zone) {
    canvas?.setActiveObject(zone.objet)
    canvas?.requestRenderAll()
    setActive(zone)
  }

  async function exporter(type: 'png' | 'jpeg' | 'pdf') {
    if (!canvas || !template) return
    setOccupe(true)
    const scene = { largeur: template.format.largeur, hauteur: template.format.hauteur }
    const tailles = taillesExport(template.format)
    const blob =
      type === 'pdf'
        ? await exporterPdf(canvas, scene, tailles.pdfPt[0], tailles.pdfPt[1], tailles.pdfPx)
        : await exporterImage(canvas, scene, tailles.imagePx, type === 'png' ? 'image/png' : 'image/jpeg')
    telecharger(blob, `${template.id}.${type === 'jpeg' ? 'jpg' : type}`)
    setOccupe(false)
  }

  const apercuTexte = (z: Zone) => {
    const texte = z.objet.text ?? ''
    return texte.length > 40 ? `${texte.slice(0, 40)}...` : texte
  }
  const taille = active ? Number(active.objet.fontSize) : 0
  const unite = template?.format.unite === 'mm' ? 'mm' : 'px'

  return (
    <main className="editeur">
      <p className="fil">
        {volet && <a href={`#/${volet.id}`}>{volet.nom}</a>} / {template?.titre ?? t('chargement.enCours')}
      </p>
      <div className="editeur-corps">
        <div className="scene" ref={refScene}>
          <canvas ref={refCanvas} />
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
                <textarea rows={3} value={active.objet.text} onChange={(e) => modifier({ text: e.target.value })} />
              </label>
              <label>
                {t('editeur.taille', { valeur: String(Math.round(taille)), unite })}
                <input
                  type="range"
                  min={Math.max(1, Math.round(active.element.taille * 0.3))}
                  max={Math.round(active.element.taille * 2)}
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
            <button type="button" disabled={!canvas || occupe} onClick={() => exporter('png')}>PNG</button>
            <button type="button" disabled={!canvas || occupe} onClick={() => exporter('jpeg')}>JPEG</button>
            <button type="button" disabled={!canvas || occupe} onClick={() => exporter('pdf')}>PDF</button>
          </p>
          {occupe && <p className="note" aria-live="polite">{t('editeur.exportEnCours')}</p>}
        </aside>
      </div>
    </main>
  )
}
